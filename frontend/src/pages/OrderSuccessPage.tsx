import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { api, mediaUrl } from '../api/client'
import type { Order } from '../api/types'
import { Price } from '../components/ui'

const PAY_LABEL: Record<string, string> = {
  vodafone_cash: 'فودافون كاش',
  fawry: 'فوري',
  card: 'بطاقة',
  instapay: 'InstaPay',
  cod: 'عند الاستلام',
}

const STATUS_AR: Record<string, string> = {
  pending: 'بانتظار تأكيد الدفع من البائع',
  confirmed: 'تم تأكيد طلبك',
  cancelled: 'ملغي',
  shipped: 'تم الشحن',
}

export default function OrderSuccessPage() {
  const { id } = useParams()
  const location = useLocation()
  const initial = (location.state as { order?: Order } | null)?.order
  const [order, setOrder] = useState<Order | null>(initial || null)
  const [error, setError] = useState('')
  const [rating, setRating] = useState(5)
  const [review, setReview] = useState('')
  const [rateBusy, setRateBusy] = useState(false)
  const [rateMsg, setRateMsg] = useState('')

  const load = useCallback(async () => {
    if (!id) return
    try {
      const o = await api<Order>(`/api/orders/${id}`)
      setOrder(o)
      setError('')
    } catch (err) {
      if (!initial) setError(err instanceof Error ? err.message : 'تعذر تحميل الطلب')
    }
  }, [id, initial])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!order || order.status !== 'pending') return
    const t = window.setInterval(() => void load(), 8000)
    return () => window.clearInterval(t)
  }, [order?.status, load])

  async function submitRating() {
    if (!order) return
    setRateBusy(true)
    setRateMsg('')
    try {
      const updated = await api<Order>(`/api/orders/${order.id}/rate`, {
        method: 'POST',
        body: JSON.stringify({ rating, review: review.trim() || null }),
      })
      setOrder(updated)
      setRateMsg('شكراً لتقييمك')
    } catch (err) {
      setRateMsg(err instanceof Error ? err.message : 'فشل التقييم')
    } finally {
      setRateBusy(false)
    }
  }

  const pending = !order || order.status === 'pending'
  const confirmed = order?.status === 'confirmed'

  return (
    <div className="page flex flex-col items-center px-5 pt-16 text-center">
      <div className="gradient-bg mb-4 flex h-16 w-16 items-center justify-center rounded-full text-2xl font-bold text-white">
        {confirmed ? '✓' : pending ? '…' : '!'}
      </div>
      <h1 className="text-2xl font-extrabold">
        {confirmed
          ? 'تم تأكيد طلبك'
          : pending
            ? 'تم إرسال طلبك'
            : STATUS_AR[order?.status || ''] || 'الطلب'}
      </h1>
      <p className="mt-2 text-muted">رقم الطلب #{id}</p>

      {pending && (
        <p className="mt-3 max-w-md text-sm text-amber-400">
          طلبك واصل لصاحب البراند مع سكرين التحويل. لما يأكد الاستلام هيجيلك إشعار: «تم تأكيد طلبك».
        </p>
      )}
      {confirmed && (
        <p className="mt-3 max-w-md text-sm text-emerald-400">
          صاحب البراند أكد استلام التحويل بنجاح.
        </p>
      )}
      {error && <p className="mt-3 text-sm text-pink-500">{error}</p>}

      {order && (
        <div className="card mt-6 w-full max-w-md space-y-2 p-5 text-start text-sm">
          <div className="flex justify-between">
            <span className="text-muted">الحالة</span>
            <span>{STATUS_AR[order.status] || order.status}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">طريقة الدفع</span>
            <span>{PAY_LABEL[order.payment_method] || order.payment_method}</span>
          </div>
          {order.payment_destination && (
            <div className="flex justify-between gap-2">
              <span className="text-muted">رقم التحويل</span>
              <span className="font-mono text-pink-500">{order.payment_destination}</span>
            </div>
          )}
          {order.payment_proof_url && (
            <div>
              <p className="mb-1 text-muted">سكرين التحويل</p>
              <img
                src={mediaUrl(order.payment_proof_url)}
                alt="إثبات"
                className="max-h-40 rounded-xl border border-line object-contain"
              />
            </div>
          )}
          <ul className="space-y-1 border-t border-line pt-2 text-subtle">
            {order.items.map((it) => (
              <li key={`${order.id}-${it.product_id}`}>
                {it.product_name} × {it.quantity}
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-1 border-t border-line pt-2 text-sm">
            <div className="flex justify-between text-subtle">
              <span>المجموع الفرعي</span>
              <Price value={order.subtotal_egp} />
            </div>
            {order.discount_amount_egp ? (
              <div className="flex justify-between text-emerald-400 font-bold">
                <span>خصم</span>
                <span>- <Price value={order.discount_amount_egp} /></span>
              </div>
            ) : null}
            <div className="flex justify-between text-subtle">
              <span>الشحن</span>
              <Price value={order.shipping_fee_egp} />
            </div>
            <div className="flex justify-between font-bold pt-1">
              <span>الإجمالي</span>
              <Price value={order.total_egp} />
            </div>
          </div>
        </div>
      )}

      {confirmed && order && order.buyer_rating == null && (
        <div className="card mt-4 w-full max-w-md space-y-3 p-5 text-start">
          <h2 className="font-bold">قيّم الخدمة</h2>
          <p className="text-xs text-muted">تقييمك يساعد البراندات الطلابية تتحسن</p>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                className={`flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold ${
                  rating >= n ? 'gradient-bg text-white' : 'bg-soft text-subtle'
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
          {rateMsg && (
            <p
              className={`text-sm ${
                rateMsg.includes('شكراً') ? 'text-emerald-400' : 'text-pink-400'
              }`}
            >
              {rateMsg}
            </p>
          )}
          <button
            type="button"
            className="btn-primary w-full"
            disabled={rateBusy}
            onClick={() => void submitRating()}
          >
            {rateBusy ? 'جاري الإرسال...' : 'إرسال التقييم'}
          </button>
        </div>
      )}

      {confirmed && order?.buyer_rating != null && (
        <p className="mt-4 text-sm text-emerald-400">قيّمت الطلب: {order.buyer_rating}/5 ✓</p>
      )}

      <div className="mt-8 flex w-full max-w-md flex-col gap-2">
        <Link to="/orders" className="btn-primary text-center">
          طلباتي
        </Link>
        <Link to="/notifications" className="btn-ghost text-center">
          الإشعارات
        </Link>
        <Link to="/" className="text-center text-sm text-muted underline">
          العودة للرئيسية
        </Link>
      </div>
    </div>
  )
}
