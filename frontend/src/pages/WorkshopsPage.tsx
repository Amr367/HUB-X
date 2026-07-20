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

  async function book(w: Workshop) {
    if (!user) {
      navigate('/onboarding')
      return
    }
    if (w.is_booked) {
      if (!confirm(`إلغاء حجزك في كورس "${w.title}"؟`)) return
      await api(`/api/workshops/${w.id}/cancel`, { method: 'POST' })
      await load()
    } else {
      navigate(`/workshops/${w.id}/pay`)
    }
  }

  return (
    <div className="page px-4 pt-8">
      <div className="mx-auto max-w-6xl">
        <h1 className="mb-1 text-2xl font-extrabold">الكورسات</h1>
        <p className="mb-5 text-sm text-muted">ورش ريادة الأعمال للطلبة</p>

        <div className="mb-6 flex max-w-md gap-2">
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
                tab === id ? 'gradient-bg text-white' : 'bg-soft text-subtle'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((w) => (
            <article key={w.id} className="card overflow-hidden flex flex-col justify-between hover:border-purple-500/30 transition-all">
              <div>
                <img src={mediaUrl(w.cover_url)} alt="" className="h-44 w-full object-cover" />
                <div className="space-y-2 p-4">
                  <h2 className="text-lg font-bold">{w.title}</h2>
                  <p className="text-sm text-purple-400 font-semibold">المحاضر: {w.instructor}</p>
                  <div className="flex flex-wrap gap-3 text-xs text-muted pt-1">
                    <span>📅 {w.event_date}</span>
                    <span>⏳ {w.duration}</span>
                    <span>📍 {w.mode === 'online' ? 'أونلاين' : 'حضوري'}</span>
                  </div>
                </div>
              </div>
              <div className="p-4 pt-0">
                <div className="flex items-center justify-between pt-2 border-t border-white/5">
                  <Price value={w.price_egp} />
                  <button
                    type="button"
                    className={`rounded-xl px-4 py-2 text-sm font-bold transition-all ${
                      w.is_booked ? 'bg-pink-500/20 text-pink-400 hover:bg-pink-500/30 border border-pink-500/30' : 'btn-primary'
                    }`}
                    onClick={() => book(w)}
                  >
                    {w.is_booked ? 'محجوز ✓ (إلغاء)' : 'ادفع واحجز'}
                  </button>
                </div>
              </div>
            </article>
          ))}

          {!items.length && (
            <p className="col-span-full py-12 text-center text-faint">
              لا توجد كورسات متاحة حالياً
            </p>
          )}
        </div>
      </div>
    </div>
  )

}
