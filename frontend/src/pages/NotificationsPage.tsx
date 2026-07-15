import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { Notification } from '../api/types'
import { useAuth } from '../context/AuthContext'

export default function NotificationsPage() {
  const { user } = useAuth()
  const [items, setItems] = useState<Notification[]>([])

  useEffect(() => {
    if (!user) return
    api<Notification[]>('/api/notifications')
      .then(setItems)
      .catch(() => setItems([]))
  }, [user])

  if (!user) {
    return (
      <div className="page flex flex-col items-center justify-center gap-3">
        <p className="text-muted">سجّل الدخول لعرض الإشعارات</p>
        <Link to="/login" className="btn-primary">تسجيل الدخول</Link>
      </div>
    )
  }

  return (
    <div className="page px-4 pt-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">الإشعارات</h1>
          <button
            type="button"
            className="text-sm text-purple-500"
            onClick={async () => {
              await api('/api/notifications/read-all', { method: 'POST' })
              setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
            }}
          >
            تعليم الكل كمقروء
          </button>
        </div>
        <div className="space-y-3">
          {items.map((n) => (
            <button
              key={n.id}
              type="button"
              className={`card w-full p-4 text-start ${!n.is_read ? 'ring-1 ring-purple-500/40' : ''}`}
              onClick={async () => {
                if (!n.is_read) {
                  await api(`/api/notifications/${n.id}/read`, { method: 'POST' })
                  setItems((prev) =>
                    prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)),
                  )
                }
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-bold">{n.title}</h3>
                <span className="text-[10px] uppercase text-pink-500">{n.type}</span>
              </div>
              <p className="mt-1 text-sm text-muted">{n.body}</p>
            </button>
          ))}
          {!items.length && <p className="py-10 text-center text-faint">لا توجد إشعارات</p>}
        </div>
      </div>
    </div>
  )
}
