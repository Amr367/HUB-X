import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, mediaUrl } from '../api/client'
import type { Bazaar } from '../api/types'
import { useAuth } from '../context/AuthContext'

export default function BazaarsPage() {
  const [tab, setTab] = useState<'upcoming' | 'mine'>('upcoming')
  const [items, setItems] = useState<Bazaar[]>([])
  const { user } = useAuth()
  const navigate = useNavigate()

  async function load() {
    if (tab === 'mine' && !user) {
      setItems([])
      return
    }
    const data = await api<Bazaar[]>(`/api/bazaars${tab === 'mine' ? '?mine=true' : ''}`)
    setItems(data)
  }

  useEffect(() => {
    load().catch(() => setItems([]))
  }, [tab, user])

  async function register(id: number) {
    if (!user) {
      navigate('/onboarding')
      return
    }
    await api(`/api/bazaars/${id}/register`, { method: 'POST' })
    await load()
  }

  return (
    <div className="page px-4 pt-8">
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-1 text-2xl font-extrabold">البازارات</h1>
        <p className="mb-5 text-sm text-muted">فعاليات وأسواق داخل الجامعات</p>

        <div className="mb-5 flex gap-2">
          <button
            type="button"
            onClick={() => setTab('upcoming')}
            className={`flex-1 rounded-xl py-2 text-sm font-bold ${
              tab === 'upcoming' ? 'gradient-bg' : 'bg-soft text-subtle'
            }`}
          >
            القادمة
          </button>
          <button
            type="button"
            onClick={() => setTab('mine')}
            className={`flex-1 rounded-xl py-2 text-sm font-bold ${
              tab === 'mine' ? 'gradient-bg' : 'bg-soft text-subtle'
            }`}
          >
            تسجيلاتي
          </button>
        </div>

        <div className="space-y-4">
          {items.map((b) => (
            <article key={b.id} className="card overflow-hidden">
              <img src={mediaUrl(b.cover_url)} alt="" className="h-36 w-full object-cover" />
              <div className="space-y-2 p-4">
                <h2 className="text-lg font-bold">{b.name}</h2>
                <p className="text-sm text-purple-500">{b.university}</p>
                <p className="text-xs text-muted">{b.location}</p>
                <div className="flex flex-wrap gap-3 text-xs text-muted">
                  <span>{b.event_date}</span>
                  {b.event_time && <span>{String(b.event_time).slice(0, 5)}</span>}
                  <span>{b.vendor_count} بائع</span>
                </div>
                <button
                  type="button"
                  className={`mt-2 w-full rounded-xl py-2.5 text-sm font-bold ${
                    b.is_registered ? 'bg-soft-strong text-muted' : 'btn-primary'
                  }`}
                  disabled={b.is_registered}
                  onClick={() => register(b.id)}
                >
                  {b.is_registered ? 'مسجّل' : 'سجّل الآن'}
                </button>
              </div>
            </article>
          ))}
          {!items.length && (
            <p className="py-10 text-center text-faint">
              {tab === 'mine' ? 'لا توجد تسجيلات بعد' : 'لا توجد بازارات قادمة'}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
