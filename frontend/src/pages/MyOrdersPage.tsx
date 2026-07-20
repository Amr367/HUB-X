import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, mediaUrl } from '../api/client'
import type { Order } from '../api/types'
import { Price } from '../components/ui'
import { useAuth } from '../context/AuthContext'

const STATUS_AR: Record<string, string> = {
  pending: 'بانتظار تأكيد البائع',
  confirmed: 'تم التأكيد',
  cancelled: 'ملغي',
  shipped: 'تم الشحن',
}

const PAY_AR: Record<string, string> = {
  vodafone_cash: 'فودافون كاش',
  instapay: 'InstaPay',
}

export default function MyOrdersPage() {
  const { user, loading: authLoading } = useAuth()
  const [orders, setOrders] = useState<Order[]>([])
  const [error, setError] = useState('')
  const [ratingFor, setRatingFor] = useState<number | null>(null)
  const [rating, setRating] = useState(5)
  const [review, setReview] = useState('')
  const [busy, setBusy] = useState<number | null>(null)

  const load = useCallback(async () => {
    setError('')
    try {
      const list = await api<Order[]>('/api/orders/mine')
      setOrders(list)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر التحميل')
    }
  }, [])

  useEffect(() => {
    if (user) void load()
  }, [user, load])

  async function submitRating(orderId: number) {
    setBusy(orderId)
    try {
      await api(`/api/orders/${orderId}/rate`, {
        method: 'POST',
        body: JSON.stringify({ rating, review: review.trim() || null }),
      })
      setRatingFor(null)
      setReview('')
      setRating(5)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل التقييم')
    } finally {
      setBusy(null)
    }
  }

  if (authLoading) {
    return <div className="page flex items-center justify-center text-muted">...</div>
  }

  if (!user) {
    return (
      <div className="page flex flex-col items-center justify-center gap-3 px-5">
        <p className="text-muted">سجّل الدخول لعرض طلباتك</p>
        <Link to="/login" className="btn-primary">
          تسجيل الدخول
        </Link>
      </div>
    )
  }

  return (
    <div className="page px-4 pt-8">
      <div className="mx-auto max-w-md">
        <div className="mb-5 flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">طلباتي</h1>
          <Link to="/cart" className="text-sm text-purple-500">
            السلة
          </Link>
        </div>

        {error && <p className="mb-3 text-sm text-pink-400">{error}</p>}

        <div className="space-y-3">
          {!orders.length && (
            <div className="card p-8 text-center text-muted">
              لا توجد طلبات بعد
              <div className="mt-3">
                <Link to="/" className="btn-primary inline-block">
                  تسوق الآن
                </Link>
              </div>
            </div>
          )}

          {orders.map((o) => (
            <article key={o.id} className="card space-y-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold">طلب #{o.id}</p>
                  <p className="text-xs text-muted">
                    {new Date(o.created_at).toLocaleString('ar-EG')}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
                    o.status === 'pending'
                      ? 'bg-amber-500/20 text-amber-400'
                      : o.status === 'confirmed'
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : 'bg-soft text-muted'
                  }`}
                >
                  {STATUS_AR[o.status] || o.status}
                </span>
              </div>

              <ul className="space-y-1 text-sm text-subtle">
                {o.items.map((it) => (
                  <li key={`${o.id}-${it.product_id}`}>
                    {it.product_name} × {it.quantity}
                  </li>
                ))}
              </ul>

              <div className="flex flex-col gap-1 text-sm pt-2 border-t border-line">
                <div className="flex justify-between text-subtle">
                  <span>المجموع الفرعي</span>
                  <Price value={o.subtotal_egp} />
                </div>
                {o.discount_amount_egp ? (
                  <div className="flex justify-between text-emerald-400 font-bold">
                    <span>خصم</span>
                    <span>- <Price value={o.discount_amount_egp} /></span>
                  </div>
                ) : null}
                <div className="flex justify-between text-subtle">
                  <span>الشحن</span>
                  <Price value={o.shipping_fee_egp} />
                </div>
                <div className="flex justify-between font-bold pt-1">
                  <span>الإجمالي ({PAY_AR[o.payment_method] || o.payment_method})</span>
                  <Price value={o.total_egp} />
                </div>
              </div>

              {o.payment_proof_url && (
                <img
                  src={mediaUrl(o.payment_proof_url)}
                  alt="سكرين"
                  className="max-h-28 rounded-xl border border-line object-contain"
                />
              )}

              {o.status === 'confirmed' && o.buyer_rating == null && ratingFor !== o.id && (
                <button
                  type="button"
                  className="btn-ghost w-full text-sm"
                  onClick={() => {
                    setRatingFor(o.id)
                    setRating(5)
                    setReview('')
                  }}
                >
                  قيّم الخدمة
                </button>
              )}

              {o.buyer_rating != null && (
                <p className="text-xs text-amber-400">تقييمك: {o.buyer_rating}/5</p>
              )}

              {ratingFor === o.id && (
                <div className="space-y-2 border-t border-line pt-3">
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(n)}
                        className={`flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold ${
                          rating >= n ? 'gradient-bg text-white' : 'bg-soft'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <input
                    className="input"
                    placeholder="تعليق اختياري"
                    value={review}
                    onChange={(e) => setReview(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn-primary flex-1 text-sm"
                      disabled={busy === o.id}
                      onClick={() => void submitRating(o.id)}
                    >
                      إرسال
                    </button>
                    <button
                      type="button"
                      className="btn-ghost text-sm"
                      onClick={() => setRatingFor(null)}
                    >
                      إلغاء
                    </button>
                  </div>
                </div>
              )}

              <Link to={`/order-success/${o.id}`} className="block text-center text-xs text-purple-500">
                تفاصيل الطلب
              </Link>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}
