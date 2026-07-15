import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import type { Order, PaymentMethod } from '../api/types'
import { Price } from '../components/ui'
import PaymentFlow, { brandWalletMethods } from '../components/PaymentFlow'
import { useShop } from '../context/ShopContext'

export default function CheckoutPage() {
  const { cart, refreshCart } = useShop()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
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

  const multiBrand = new Set(cart.items.map((i) => i.product.brand_id)).size > 1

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
          amount={cart.total_egp}
          methods={walletMethods}
          loading={loading}
          error={error}
          requireProof
          confirmLabel="تم التحويل — إرسال الطلب للبراند"
          onConfirm={placeOrder}
          summary={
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
                <Price value={cart.total_egp} />
              </div>
            </div>
          }
        />
      </div>
    </div>
  )
}
