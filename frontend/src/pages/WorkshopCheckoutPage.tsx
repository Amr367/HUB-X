import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, mediaUrl } from '../api/client'
import type { PaymentMethod, Workshop } from '../api/types'
import PaymentFlow from '../components/PaymentFlow'
import { useAuth } from '../context/AuthContext'

export default function WorkshopCheckoutPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [workshop, setWorkshop] = useState<Workshop | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    api<Workshop>(`/api/workshops/${id}`)
      .then(setWorkshop)
      .catch(() => setWorkshop(null))
  }, [id])

  if (!user) {
    return (
      <div className="page flex flex-col items-center justify-center gap-3 px-5">
        <p className="text-muted">سجّل الدخول لحجز الكورس</p>
        <Link to="/login" className="btn-primary">تسجيل الدخول</Link>
      </div>
    )
  }

  if (!workshop) {
    return (
      <div className="page flex items-center justify-center text-muted">جاري التحميل...</div>
    )
  }

  if (workshop.is_booked) {
    return (
      <div className="page flex flex-col items-center justify-center gap-3 px-5">
        <p className="text-emerald-400">أنت مشترك بالفعل في هذا الكورس</p>
        <Link to="/workshops" className="btn-primary">رجوع للكورسات</Link>
      </div>
    )
  }

  async function pay(method: PaymentMethod) {
    setLoading(true)
    setError('')
    try {
      await api(`/api/workshops/${workshop!.id}/book`, {
        method: 'POST',
        body: JSON.stringify({ payment_method: method }),
      })
      navigate('/workshop-success', {
        state: {
          workshop,
          payment_method: method,
        },
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل الدفع')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page px-4 pt-8">
      <div className="mx-auto max-w-md">
        <Link to="/workshops" className="text-sm text-muted">← رجوع</Link>
        <div className="card p-4 space-y-2 mb-4 border border-purple-500/30 bg-purple-500/10">
          <h3 className="font-bold text-sm text-purple-300">بيانات الحجز المربوطة بحسابك:</h3>
          <div className="text-xs space-y-1 text-subtle">
            <p>👤 <strong>الاسم:</strong> {user.full_name}</p>
            <p>✉️ <strong>البريد الجامعي:</strong> {user.email}</p>
            {user.phone && <p>📞 <strong>رقم الهاتف:</strong> {user.phone}</p>}
            {user.university_name && <p>🎓 <strong>الجامعة:</strong> {user.university_name}</p>}
          </div>
        </div>

        <PaymentFlow
          amount={workshop.price_egp}
          loading={loading}
          error={error}
          confirmLabel="تأكيد الدفع والحجز"
          onConfirm={pay}
          summary={
            <div className="card overflow-hidden">
              <img src={mediaUrl(workshop.cover_url)} alt="" className="h-32 w-full object-cover" />
              <div className="space-y-1 p-4">
                <h2 className="font-bold">{workshop.title}</h2>
                <p className="text-sm text-muted">المحاضر: {workshop.instructor}</p>
                <p className="text-xs text-faint">
                  {workshop.event_date} · {workshop.duration} ·{' '}
                  {workshop.mode === 'online' ? 'أونلاين' : 'حضوري'}
                </p>
              </div>
            </div>
          }
        />
      </div>
    </div>
  )
}
