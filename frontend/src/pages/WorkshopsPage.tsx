import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, mediaUrl } from '../api/client'
import type { Workshop } from '../api/types'
import { Price } from '../components/ui'
import { useAuth } from '../context/AuthContext'

type Tab = 'all' | 'online' | 'in_person'

export default function WorkshopsPage() {
  const [tab, setTab] = useState<Tab>('all')
  const [items, setItems] = useState<Workshop[]>([])
  const { user } = useAuth()
  const navigate = useNavigate()

  async function load() {
    const params = tab === 'all' ? '' : `?mode=${tab}`
    const data = await api<Workshop[]>(`/api/workshops${params}`)
    setItems(data)
  }

  useEffect(() => {
    load().catch(() => setItems([]))
  }, [tab])

  async function book(id: number) {
    if (!user) {
      navigate('/onboarding')
      return
    }
    navigate(`/workshops/${id}/pay`)
  }

  return (
    <div className="page px-4 pt-8">
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-1 text-2xl font-extrabold">الكورسات</h1>
        <p className="mb-5 text-sm text-muted">ورش ريادة الأعمال للطلبة</p>

        <div className="mb-5 flex gap-2">
          {(
            [
              ['all', 'الكل'],
              ['online', 'أونلاين'],
              ['in_person', 'حضوري'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex-1 rounded-xl py-2 text-sm font-bold ${
                tab === id ? 'gradient-bg' : 'bg-soft text-subtle'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="space-y-4">
          {items.map((w) => (
            <article key={w.id} className="card overflow-hidden">
              <img src={mediaUrl(w.cover_url)} alt="" className="h-36 w-full object-cover" />
              <div className="space-y-2 p-4">
                <h2 className="text-lg font-bold">{w.title}</h2>
                <p className="text-sm text-muted">المحاضر: {w.instructor}</p>
                <div className="flex flex-wrap gap-3 text-xs text-muted">
                  <span>{w.event_date}</span>
                  <span>{w.duration}</span>
                  <span>{w.mode === 'online' ? 'أونلاين' : 'حضوري'}</span>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <Price value={w.price_egp} />
                  <button
                    type="button"
                    className={`rounded-xl px-4 py-2 text-sm font-bold ${
                      w.is_booked ? 'bg-soft-strong text-muted' : 'btn-primary'
                    }`}
                    disabled={w.is_booked}
                    onClick={() => book(w.id)}
                  >
                    {w.is_booked ? 'محجوز ✓' : 'ادفع واحجز'}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}
