import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, Heart, Minus, Plus, Share2 } from 'lucide-react'
import { api, mediaUrl } from '../api/client'
import type { Order, PaymentMethod, Product, PromoCode } from '../api/types'
import PaymentFlow, { brandWalletMethods } from '../components/PaymentFlow'
import { Price, Stars } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useShop } from '../context/ShopContext'

export default function ProductDetailPage() {
  const { id } = useParams()
  const [product, setProduct] = useState<Product | null>(null)
  const [qty, setQty] = useState(1)
  const [showPay, setShowPay] = useState(false)
  const [busy, setBusy] = useState(false)
  const [payError, setPayError] = useState('')
  const [cartMsg, setCartMsg] = useState('')
  const [promoInput, setPromoInput] = useState('')
  const [promoError, setPromoError] = useState('')
  const [promoBusy, setPromoBusy] = useState(false)
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null)

  const { user } = useAuth()
  const { addToCart, updateCart, toggleWishlist, wishlistIds } = useShop()
  const navigate = useNavigate()

  useEffect(() => {
    if (!id) return
    api<Product>(`/api/products/${id}`).then(setProduct).catch(() => {})
  }, [id])

  const walletMethods = useMemo(
    () => brandWalletMethods(product?.vodafone_cash, product?.instapay_number),
    [product],
  )

  if (!product) {
    return <div className="page flex items-center justify-center text-muted">جاري التحميل...</div>
  }

  const liked = wishlistIds.has(product.id)
  const shipping = product.offers_shipping ? (product.shipping_fee_egp || 0) : 0
  const subtotal = product.price_egp * qty
  const discountAmount = appliedPromo ? subtotal * (appliedPromo.discount_percent / 100) : 0
  const total = Math.max(0, subtotal - discountAmount + shipping)

  async function ensureAuth() {
    if (!user) {
      navigate('/onboarding')
      return false
    }
    return true
  }

  async function applyPromo() {
    const code = promoInput.trim().toUpperCase()
    if (!code) return
    setPromoBusy(true)
    setPromoError('')
    try {
      const promo = await api<PromoCode>(`/api/promo-codes/validate?code=${encodeURIComponent(code)}`)
      if (promo.brand_id && promo.brand_id !== product?.brand_id) {
        throw new Error('كود الخصم لا يسري على هذا البراند')
      }
      setAppliedPromo(promo)
    } catch (err) {
      setPromoError(err instanceof Error ? err.message : 'كود غير صحيح')
      setAppliedPromo(null)
    } finally {
      setPromoBusy(false)
    }
  }

  async function onBuy(
    method: PaymentMethod,
    meta?: { payment_proof_url?: string; buyer_note?: string; sender_phone?: string },
  ) {
    setBusy(true)
    setPayError('')
    try {
      const order = await api<Order>('/api/orders/buy-now', {
        method: 'POST',
        body: JSON.stringify({
          product_id: product!.id,
          quantity: qty,
          payment_method: method,
          payment_proof_url: meta?.payment_proof_url,
          buyer_note: meta?.buyer_note,
          sender_phone: meta?.sender_phone,
          promo_code: appliedPromo?.code || null,
        }),
      })
      navigate(`/order-success/${order.id}`, { state: { order } })
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'فشل الدفع')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page pb-24">
      <div className="mx-auto max-w-5xl px-4 pt-6">
        <div className="md:grid md:grid-cols-2 md:gap-8 items-start">
          {/* Image & Header Actions Column */}
          <div className="relative overflow-hidden rounded-2xl border border-line bg-card">
            <img src={mediaUrl(product.image_url)} alt={product.name} className="aspect-square w-full object-cover md:max-h-[480px]" />
            <Link to={-1 as unknown as string} onClick={(e) => { e.preventDefault(); navigate(-1) }} className="absolute start-4 top-4 rounded-full scrim p-2 text-white backdrop-blur">
              <ArrowRight size={18} />
            </Link>
            <div className="absolute end-4 top-4 flex gap-2">
              <button
                type="button"
                className="rounded-full scrim p-2 text-white backdrop-blur"
                onClick={async () => {
                  if (!(await ensureAuth())) return
                  toggleWishlist(product.id)
                }}
              >
                <Heart size={18} className={liked ? 'fill-pink-500 text-pink-500' : ''} />
              </button>
              <button
                type="button"
                className="rounded-full scrim p-2 text-white backdrop-blur"
                onClick={() => navigator.share?.({ title: product.name, url: window.location.href }).catch(() => {})}
              >
                <Share2 size={18} />
              </button>
            </div>
          </div>

          {/* Product Details & Actions Column */}
          <div className="pt-4 md:pt-0">

        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold">{product.name}</h1>
            {product.brand_slug && (
              <Link to={`/brand/${product.brand_slug}`} className="text-sm text-purple-500">
                {product.brand_name}
              </Link>
            )}
          </div>
          <Stars rating={product.rating} />
        </div>
        <div className="mt-3 text-xl">
          <Price value={product.price_egp} />
        </div>
        <p className="mt-4 leading-7 text-subtle">{product.description}</p>

        <div className="card mt-5 flex items-center justify-between p-4">
          <span className="font-semibold">الكمية</span>
          <div className="flex items-center gap-3 rounded-xl bg-soft px-3 py-2">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="إنقاص">
              <Minus size={16} />
            </button>
            <span className="min-w-6 text-center font-bold">{qty}</span>
            <button type="button" onClick={() => setQty((q) => Math.min(50, q + 1))} aria-label="زيادة">
              <Plus size={16} />
            </button>
          </div>
        </div>

        <div className="card mt-3 space-y-1 p-4 text-sm">
          <div className="flex justify-between text-subtle">
            <span>المجموع الفرعي ({qty})</span>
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
            {shipping > 0 ? <Price value={shipping} /> : <span>بدون شحن</span>}
          </div>
          <div className="flex justify-between border-t border-line pt-2 font-bold">
            <span>الإجمالي</span>
            <Price value={total} />
          </div>
        </div>

        {showPay && (
          <div className="card mt-3 p-4 space-y-3">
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
        )}

        <div className="card mt-5 p-4">
          <p className="mb-2 text-sm font-bold">طرق دفع البراند</p>
          {walletMethods.length ? (
            <div className="space-y-2">
              {walletMethods.map((m) => (
                <div key={m.id} className="rounded-xl bg-soft px-3 py-2 text-sm">
                  <p className="font-semibold">{m.label}</p>
                  <p className="font-mono text-pink-500">{m.destination}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">صاحب البراند لسه ما أضافش فودافون كاش أو إنستا باي.</p>
          )}
        </div>

        {!showPay && (
          <div className="mt-5 flex gap-2">
            <button
              type="button"
              className="btn-ghost flex-1"
              disabled={busy}
              onClick={async () => {
                if (!(await ensureAuth())) return
                setBusy(true)
                try {
                  await updateCart(product.id, qty)
                  setCartMsg(`تمت إضافة ${qty} للسلة`)
                } catch {
                  await addToCart(product.id)
                  setCartMsg('تمت الإضافة للسلة')
                } finally {
                  setBusy(false)
                }
              }}
            >
              أضف للسلة
            </button>
            <button
              type="button"
              className="btn-primary flex-1"
              disabled={busy || !walletMethods.length}
              onClick={async () => {
                if (!(await ensureAuth())) return
                setShowPay(true)
                window.setTimeout(() => {
                  document.getElementById('pay-flow')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }, 50)
              }}
            >
              ادفع الآن
            </button>
          </div>
        )}

        {!walletMethods.length && (
          <p className="mt-3 text-center text-sm text-pink-500">
            لا يمكن إتمام الدفع حتى يضيف صاحب البراند أرقام المحفظة من الداشبورد.
          </p>
        )}

        {showPay && (
          <div id="pay-flow" className="mt-5 scroll-mt-4">
            <button
              type="button"
              className="mb-3 text-sm text-muted"
              onClick={() => setShowPay(false)}
            >
              ← إلغاء الدفع
            </button>
            <PaymentFlow
              amount={total}
              methods={walletMethods}
              loading={busy}
              error={payError}
              requireProof
              confirmLabel="تم التحويل — إرسال الطلب للبراند"
              onConfirm={onBuy}
            />
          </div>
        )}

        {cartMsg && <p className="mt-3 text-sm text-emerald-400">{cartMsg}</p>}
          </div>
        </div>
      </div>
    </div>
  )
}

