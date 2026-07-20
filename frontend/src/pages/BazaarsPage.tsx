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

  async function toggleRegister(bazaar: Bazaar) {
    if (!user) {
      navigate('/onboarding')
      return
    }
    if (bazaar.is_registered) {
      if (!confirm(`إلغاء تسجيلك في بازار "${bazaar.name}"؟`)) return
      await api(`/api/bazaars/${bazaar.id}/unregister`, { method: 'POST' })
    } else {
      await api(`/api/bazaars/${bazaar.id}/register`, { method: 'POST' })
    }
    await load()
  }

  return (
    <div className="page px-4 pt-8">
      <div className="mx-auto max-w-6xl">
        <h1 className="mb-1 text-2xl font-extrabold">البازارات</h1>
        <p className="mb-5 text-sm text-muted">فعاليات وأسواق داخل الجامعات</p>

        <div className="mb-6 flex max-w-md gap-2">
          <button
            type="button"
            onClick={() => setTab('upcoming')}
            className={`flex-1 rounded-xl py-2 text-sm font-bold ${
              tab === 'upcoming' ? 'gradient-bg text-white' : 'bg-soft text-subtle'
            }`}
          >
            القادمة
          </button>
          <button
            type="button"
            onClick={() => setTab('mine')}
            className={`flex-1 rounded-xl py-2 text-sm font-bold ${
              tab === 'mine' ? 'gradient-bg text-white' : 'bg-soft text-subtle'
            }`}
          >
            تسجيلاتي
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((b) => (
            <article key={b.id} className="card overflow-hidden flex flex-col justify-between hover:border-purple-500/30 transition-all">
              <div>
                <img src={mediaUrl(b.cover_url)} alt="" className="h-44 w-full object-cover" />
                <div className="space-y-2 p-4">
                  <h2 className="text-lg font-bold">{b.name}</h2>
                  <p className="text-sm text-purple-400 font-semibold">{b.university}</p>
                  <p className="text-xs text-muted">{b.location}</p>
                  <div className="flex flex-wrap gap-3 text-xs text-muted pt-1">
                    <span>📅 {b.event_date}</span>
                    {b.event_time && <span>⏰ {String(b.event_time).slice(0, 5)}</span>}
                    <span>🎪 {b.vendor_count} بائع</span>
                  </div>
                </div>
              </div>
              <div className="p-4 pt-0">
                <button
                  type="button"
                  className={`w-full rounded-xl py-2.5 text-sm font-bold transition-all ${
                    b.is_registered ? 'bg-pink-500/20 text-pink-400 hover:bg-pink-500/30 border border-pink-500/30' : 'btn-primary'
                  }`}
                  onClick={() => toggleRegister(b)}
                >
                  {b.is_registered ? 'مسجّل ✓ (اضغط لإلغاء التسجيل)' : 'سجّل الآن'}
                </button>
              </div>
            </article>
          ))}

          {!items.length && (
            <p className="col-span-full py-12 text-center text-faint">
              {tab === 'mine' ? 'لا توجد تسجيلات بعد' : 'لا توجد بازارات قادمة'}
            </p>
          )}
        </div>
      </div>
    </div>
  )

}
