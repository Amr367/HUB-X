import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import type { Order, PaymentMethod, PromoCode } from '../api/types'
import { Price } from '../components/ui'
import PaymentFlow, { brandWalletMethods } from '../components/PaymentFlow'
import { useShop } from '../context/ShopContext'

export default function CheckoutPage() {
  const { cart, refreshCart } = useShop()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [promoInput, setPromoInput] = useState('')
  const [promoError, setPromoError] = useState('')
  const [promoBusy, setPromoBusy] = useState(false)
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null)
  const navigate = useNavigate()

  const walletMethods = useMemo(() => {
    if (!cart?.items.length) return []
    const brands = new Map<number, { vf?: string | null; ip?: string | null; name?: string | null }>()
    for (const item of cart.items) {
      brands.set(item.product.brand_id, {
        vf: item.product.vodafone_cash,
        ip: item.product.instapay_number,
        name: item.product.brand_name,
      })
    }
    if (brands.size > 1) return []
    const b = [...brands.values()][0]
    return brandWalletMethods(b.vf, b.ip)
  }, [cart])

  if (!cart?.items.length) {
    return (
      <div className="page flex flex-col items-center justify-center gap-3">
        <p className="text-muted">السلة فارغة</p>
        <Link to="/" className="btn-primary">تسوق الآن</Link>
      </div>
    )
  }

  async function placeOrder(method: PaymentMethod, meta?: { payment_proof_url?: string; buyer_note?: string; sender_phone?: string }) {
    setLoading(true)
    setError('')
    try {
      const order = await api<Order>('/api/orders/checkout', {
        method: 'POST',
        body: JSON.stringify({
          payment_method: method,
          payment_proof_url: meta?.payment_proof_url,
          buyer_note: meta?.buyer_note,
          sender_phone: meta?.sender_phone,
          promo_code: appliedPromo?.code || null,
        }),
      })
      await refreshCart()
      navigate(`/order-success/${order.id}`, { state: { order } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل الطلب')
    } finally {
      setLoading(false)
    }
  }

  async function applyPromo() {
    const code = promoInput.trim().toUpperCase()
    if (!code) return
    setPromoBusy(true)
    setPromoError('')
    try {
      const promo = await api<PromoCode>(`/api/promo-codes/validate?code=${encodeURIComponent(code)}`)
      if (promo.brand_id) {
        const cartBrandId = cart?.items[0]?.product.brand_id
        if (promo.brand_id !== cartBrandId) {
          throw new Error('كود الخصم لا يسري على هذا البراند')
        }
      }
      setAppliedPromo(promo)
    } catch (err) {
      setPromoError(err instanceof Error ? err.message : 'كود غير صحيح')
      setAppliedPromo(null)
    } finally {
      setPromoBusy(false)
    }
  }

  const multiBrand = new Set(cart.items.map((i) => i.product.brand_id)).size > 1

  const subtotal = cart.subtotal_egp
  const discountAmount = appliedPromo ? subtotal * (appliedPromo.discount_percent / 100) : 0
  const finalTotal = Math.max(0, subtotal - discountAmount + cart.shipping_fee_egp)

  return (
    <div className="page px-4 pt-8">
      <div className="mx-auto max-w-md">
        <h1 className="mb-2 text-2xl font-extrabold">إتمام الشراء والدفع</h1>
        <p className="mb-5 text-sm text-muted">حوّل على رقم فودافون كاش أو إنستا باي الخاص بالبراند</p>

        {multiBrand && (
          <div className="card mb-4 p-4 text-sm text-pink-500">
            السلة فيها براندات مختلفة. ادفع كل منتج من صفحته (ادفع الآن) أو اترك براند واحد فقط في السلة.
          </div>
        )}

        <PaymentFlow
          amount={finalTotal}
          methods={walletMethods}
          loading={loading}
          error={error}
          requireProof
          confirmLabel="تم التحويل — إرسال الطلب للبراند"
          onConfirm={placeOrder}
          summary={
            <div className="space-y-4">
              <div className="card space-y-2 p-4 text-sm">
                <h2 className="font-bold">ملخص الطلب</h2>
                {cart.items.map((i) => (
                  <div key={i.id} className="flex justify-between gap-2">
                    <span className="text-subtle">
                      {i.product.name} × {i.quantity}
                    </span>
                    <Price value={i.product.price_egp * i.quantity} />
                  </div>
                ))}
                
                <div className="flex justify-between text-muted border-t border-line pt-2">
                  <span>المجموع الفرعي</span>
                  <Price value={subtotal} />
                </div>
                
                {appliedPromo && (
                  <div className="flex justify-between text-emerald-400 font-bold">
                    <span>خصم ({appliedPromo.discount_percent}%)</span>
                    <span>- <Price value={discountAmount} /></span>
                  </div>
                )}
                
                <div className="flex justify-between text-muted">
                  <span>الشحن</span>
                  {cart.shipping_fee_egp > 0 ? (
                    <Price value={cart.shipping_fee_egp} />
                  ) : (
                    <span>بدون شحن</span>
                  )}
                </div>
                <div className="flex justify-between border-t border-line pt-2 font-bold">
                  <span>الإجمالي</span>
                  <Price value={finalTotal} />
                </div>
              </div>

              <div className="card p-4 space-y-3">
                <h3 className="font-bold text-sm">هل لديك كود خصم؟</h3>
                <div className="flex gap-2">
                  <input
                    className="input flex-1 !py-2 text-sm uppercase placeholder:normal-case"
                    placeholder="أدخل كود الخصم"
                    value={promoInput}
                    onChange={(e) => {
                      setPromoInput(e.target.value)
                      if (appliedPromo && e.target.value.toUpperCase() !== appliedPromo.code) {
                        setAppliedPromo(null)
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn-primary text-sm px-4 whitespace-nowrap"
                    disabled={promoBusy || !promoInput.trim() || promoInput.toUpperCase() === appliedPromo?.code}
                    onClick={applyPromo}
                  >
                    {promoBusy ? 'جاري...' : 'تطبيق'}
                  </button>
                </div>
                {promoError && <p className="text-xs text-pink-500">{promoError}</p>}
                {appliedPromo && (
                  <p className="text-xs text-emerald-400 font-bold">
                    تم تطبيق كود {appliedPromo.code} بنجاح!
                  </p>
                )}
              </div>
            </div>
          }
        />
      </div>
    </div>
  )
}
