import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { api } from '../api/client'
import type { Brand, User, UserRole } from '../api/types'
import { Price } from '../components/ui'
import { useAuth } from '../context/AuthContext'

type SubRow = {
  brand: Brand
  owner_name: string
  owner_email: string
  university_name?: string | null
  student_id?: string | null
}

type Pricing = {
  brand_subscription_fee_egp: number
  admin_vodafone_cash?: string | null
  admin_instapay?: string | null
}

type AdminUser = User & {
  brand_name?: string | null
  brand_status?: string | null
  created_at?: string | null
}

const PLANS = [
  { days: 15, kind: 'free' as const, label: '15 يوم فري' },
  { days: 30, kind: 'paid' as const, label: 'شهر مدفوع' },
  { days: 90, kind: 'paid' as const, label: '3 شهور' },
]

const ROLE_AR: Record<string, string> = {
  student: 'طالب',
  brand_owner: 'صاحب براند',
  regular: 'مستخدم',
  admin: 'إدمن',
}

function formatExpiry(iso?: string | null) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return iso
  }
}

function daysLeft(iso?: string | null) {
  if (!iso) return null
  const ms = new Date(iso).getTime() - Date.now()
  return Math.max(0, Math.ceil(ms / 86400000))
}

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth()
  const [tab, setTab] = useState<'subs' | 'users'>('subs')
  const [rows, setRows] = useState<SubRow[]>([])
  const [filter, setFilter] = useState('pending_subscription')
  const [pricing, setPricing] = useState<Pricing>({
    brand_subscription_fee_egp: 299,
    admin_vodafone_cash: '',
    admin_instapay: '',
  })
  const [users, setUsers] = useState<AdminUser[]>([])
  const [userQ, setUserQ] = useState('')
  const [userRole, setUserRole] = useState('all')
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const [editForm, setEditForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    role: 'regular' as UserRole,
    university_name: '',
    student_id: '',
    new_password: '',
  })
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState<number | null>(null)
  const [customDays, setCustomDays] = useState<Record<number, number>>({})

  const loadSubs = useCallback(async () => {
    const list = await api<SubRow[]>(`/api/admin/subscriptions?status_filter=${filter}`)
    setRows(list)
    const s = await api<Pricing>('/api/admin/settings')
    setPricing(s)
  }, [filter])

  const loadUsers = useCallback(async () => {
    const params = new URLSearchParams()
    if (userRole !== 'all') params.set('role', userRole)
    if (userQ.trim()) params.set('q', userQ.trim())
    const list = await api<AdminUser[]>(`/api/admin/users?${params}`)
    setUsers(list)
  }, [userQ, userRole])

  const load = useCallback(async () => {
    setError('')
    try {
      if (tab === 'subs') await loadSubs()
      else await loadUsers()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر التحميل')
    }
  }, [tab, loadSubs, loadUsers])

  useEffect(() => {
    if (user?.role === 'admin') load()
  }, [user, load])

  if (authLoading) return <div className="page flex items-center justify-center text-muted">...</div>
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'admin') return <Navigate to="/profile" replace />

  async function saveSettings(e: FormEvent) {
    e.preventDefault()
    setMsg('')
    try {
      const s = await api<Pricing>('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(pricing),
      })
      setPricing(s)
      setMsg('تم حفظ أرقام الدفع ورسوم الاشتراك')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل الحفظ')
    }
  }

  async function grant(
    brandId: number,
    days: number,
    kind: 'free' | 'paid',
    mode: 'activate' | 'renew',
    extend = false,
  ) {
    setBusy(brandId)
    setError('')
    try {
      const path =
        mode === 'activate'
          ? `/api/admin/subscriptions/${brandId}/activate`
          : `/api/admin/subscriptions/${brandId}/renew`
      await api(path, {
        method: 'POST',
        body: JSON.stringify({ days, kind, extend }),
      })
      setMsg(
        kind === 'free'
          ? `تم التفعيل فري لمدة ${days} يوم — هيقفل لوحده بعد انتهاء المدة`
          : `تم تفعيل اشتراك ${days} يوم — هيقفل لوحده بعد انتهاء المدة`,
      )
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل العملية')
    } finally {
      setBusy(null)
    }
  }

  function openEdit(u: AdminUser) {
    setEditing(u)
    setEditForm({
      full_name: u.full_name,
      email: u.email,
      phone: u.phone || '',
      role: u.role,
      university_name: u.university_name || '',
      student_id: u.student_id || '',
      new_password: '',
    })
    setMsg('')
    setError('')
  }

  async function saveUser(e: FormEvent) {
    e.preventDefault()
    if (!editing) return
    setBusy(editing.id)
    setError('')
    try {
      const body: Record<string, string> = {
        full_name: editForm.full_name,
        email: editForm.email,
        phone: editForm.phone || '',
        role: editForm.role,
        university_name: editForm.university_name || '',
        student_id: editForm.student_id || '',
      }
      if (editForm.new_password.trim()) body.new_password = editForm.new_password.trim()
      await api(`/api/admin/users/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      })
      setMsg('تم تحديث المستخدم')
      setEditing(null)
      await loadUsers()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل التعديل')
    } finally {
      setBusy(null)
    }
  }

  async function deleteUser(u: AdminUser) {
    if (!user || u.id === user.id) {
      setError('لا يمكنك حذف حسابك الحالي')
      return
    }
    const ok = window.confirm(`حذف المستخدم "${u.full_name}" نهائياً؟\nهيتحذف معاه البراند والمنتجات المرتبطة لو موجودة.`)
    if (!ok) return
    setBusy(u.id)
    setError('')
    try {
      await api(`/api/admin/users/${u.id}`, { method: 'DELETE' })
      setMsg(`تم حذف: ${u.full_name}`)
      if (editing?.id === u.id) setEditing(null)
      await loadUsers()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل الحذف')
    } finally {
      setBusy(null)
    }
  }

  const meId = user.id

  return (
    <div className="page px-4 pt-8">
      <div className="mx-auto max-w-3xl">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-purple-500">لوحة الإدمن</p>
            <h1 className="text-2xl font-extrabold">إدارة المنصة</h1>
          </div>
          <Link to="/profile" className="text-sm text-muted">
            حسابي
          </Link>
        </div>

        <div className="mb-5 flex gap-2">
          <button
            type="button"
            onClick={() => setTab('subs')}
            className={`flex-1 rounded-xl py-2.5 text-sm font-bold ${
              tab === 'subs' ? 'gradient-bg text-white' : 'bg-soft text-subtle'
            }`}
          >
            الاشتراكات
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`flex-1 rounded-xl py-2.5 text-sm font-bold ${
              tab === 'users' ? 'gradient-bg text-white' : 'bg-soft text-subtle'
            }`}
          >
            المستخدمين
          </button>
        </div>

        {msg && <p className="mb-3 text-sm text-emerald-400">{msg}</p>}
        {error && <p className="mb-3 text-sm text-pink-400">{error}</p>}

        {tab === 'subs' && (
          <>
            <form onSubmit={saveSettings} className="card mb-5 space-y-3 p-4">
              <h2 className="font-bold">طرق استلام رسوم الاشتراك</h2>
              <p className="text-xs text-muted">الطالب هيحوّل على الأرقام دي قبل ما تفعّل حسابه</p>
              <div>
                <label className="mb-1 block text-sm">رسوم الاشتراك (ج.م)</label>
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={pricing.brand_subscription_fee_egp}
                  onChange={(e) =>
                    setPricing({ ...pricing, brand_subscription_fee_egp: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-sm">فودافون كاش (رقم الإدمن)</label>
                <input
                  className="input"
                  value={pricing.admin_vodafone_cash || ''}
                  onChange={(e) => setPricing({ ...pricing, admin_vodafone_cash: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm">InstaPay (رقم/حساب الإدمن)</label>
                <input
                  className="input"
                  value={pricing.admin_instapay || ''}
                  onChange={(e) => setPricing({ ...pricing, admin_instapay: e.target.value })}
                />
              </div>
              <button className="btn-primary w-full">حفظ الإعدادات</button>
            </form>

            <div className="mb-4 flex flex-wrap gap-2">
              {(
                [
                  ['pending_subscription', 'قيد الانتظار'],
                  ['active', 'مفعّل'],
                  ['suspended', 'منتهي'],
                  ['rejected', 'مرفوض'],
                  ['all', 'الكل'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`rounded-xl px-3 py-2 text-xs font-bold sm:text-sm ${
                    filter === id ? 'gradient-bg text-white' : 'bg-soft text-subtle'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {!rows.length && <div className="card p-8 text-center text-muted">لا توجد طلبات</div>}
              {rows.map(({ brand, owner_name, owner_email, university_name, student_id }) => {
                const left = daysLeft(brand.subscription_expires_at)
                const custom = customDays[brand.id] ?? 15
                return (
                  <article key={brand.id} className="card space-y-3 p-4">
                    <div className="flex justify-between gap-2">
                      <div>
                        <p className="font-bold">{brand.name}</p>
                        <p className="text-xs text-muted">
                          {owner_name} · {owner_email}
                        </p>
                        <p className="text-xs text-faint">
                          {university_name} · {student_id}
                        </p>
                      </div>
                      <span className="text-[11px] text-amber-400">{brand.status}</span>
                    </div>

                    <div className="text-sm">
                      الرسوم: <Price value={brand.subscription_fee_egp || 0} />
                      {' · '}
                      {brand.subscription_payment_method === 'vodafone_cash'
                        ? 'فودافون كاش'
                        : 'InstaPay'}
                      {brand.subscription_paid_to && (
                        <span className="ms-2 font-mono text-pink-500">
                          {brand.subscription_paid_to}
                        </span>
                      )}
                    </div>
                    {brand.subscription_note && (
                      <p className="text-xs text-muted">ملاحظة: {brand.subscription_note}</p>
                    )}

                    {(brand.status === 'active' || brand.status === 'suspended') && (
                      <div className="rounded-xl bg-soft px-3 py-2 text-xs text-subtle">
                        {brand.subscription_kind === 'free' ? 'فترة مجانية' : 'اشتراك مدفوع'}
                        {brand.subscription_days ? ` · ${brand.subscription_days} يوم` : ''}
                        {' · ينتهي: '}
                        {formatExpiry(brand.subscription_expires_at)}
                        {brand.status === 'active' && left != null && (
                          <span className="text-emerald-500"> · متبقي {left} يوم</span>
                        )}
                        {brand.status === 'suspended' && (
                          <span className="text-pink-500"> · مقفول تلقائياً</span>
                        )}
                      </div>
                    )}

                    {brand.status === 'pending_subscription' && (
                      <div className="space-y-2 pt-1">
                        <p className="text-xs text-muted">
                          اختَر مدة التفعيل (هتقفل لوحدها بعد الانتهاء):
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {PLANS.map((p) => (
                            <button
                              key={`${p.days}-${p.kind}`}
                              type="button"
                              className="btn-primary flex-1 text-sm"
                              disabled={busy === brand.id}
                              onClick={() => grant(brand.id, p.days, p.kind, 'activate')}
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <input
                            className="input"
                            type="number"
                            min={1}
                            max={3650}
                            value={custom}
                            onChange={(e) =>
                              setCustomDays({
                                ...customDays,
                                [brand.id]: Number(e.target.value) || 1,
                              })
                            }
                            placeholder="أيام مخصصة"
                          />
                          <button
                            type="button"
                            className="btn-ghost whitespace-nowrap"
                            disabled={busy === brand.id}
                            onClick={() => grant(brand.id, custom, 'free', 'activate')}
                          >
                            فري مخصص
                          </button>
                          <button
                            type="button"
                            className="btn-ghost whitespace-nowrap"
                            disabled={busy === brand.id}
                            onClick={() => grant(brand.id, custom, 'paid', 'activate')}
                          >
                            مدفوع مخصص
                          </button>
                        </div>
                        <button
                          type="button"
                          className="btn-ghost w-full text-pink-500"
                          disabled={busy === brand.id}
                          onClick={async () => {
                            setBusy(brand.id)
                            try {
                              await api(`/api/admin/subscriptions/${brand.id}/reject`, {
                                method: 'POST',
                              })
                              await load()
                            } finally {
                              setBusy(null)
                            }
                          }}
                        >
                          رفض الطلب
                        </button>
                      </div>
                    )}

                    {(brand.status === 'active' || brand.status === 'suspended') && (
                      <div className="space-y-2 border-t border-line pt-3">
                        <p className="text-xs text-muted">
                          {brand.status === 'suspended' ? 'تجديد بعد الانتهاء:' : 'تمديد الاشتراك:'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {PLANS.map((p) => (
                            <button
                              key={`r-${p.days}-${p.kind}`}
                              type="button"
                              className="btn-ghost flex-1 text-sm"
                              disabled={busy === brand.id}
                              onClick={() =>
                                grant(
                                  brand.id,
                                  p.days,
                                  p.kind,
                                  'renew',
                                  brand.status === 'active',
                                )
                              }
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          </>
        )}

        {tab === 'users' && (
          <div className="space-y-4">
            <div className="card space-y-3 p-4">
              <h2 className="font-bold">المستخدمين</h2>
              <input
                className="input"
                placeholder="بحث بالاسم أو البريد أو رقم الطالب..."
                value={userQ}
                onChange={(e) => setUserQ(e.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['all', 'الكل'],
                    ['student', 'طالب'],
                    ['regular', 'مستخدم'],
                    ['brand_owner', 'براند'],
                    ['admin', 'إدمن'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setUserRole(id)}
                    className={`rounded-xl px-3 py-2 text-xs font-bold ${
                      userRole === id ? 'gradient-bg text-white' : 'bg-soft text-subtle'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {editing && (
              <form onSubmit={saveUser} className="card space-y-3 border border-purple-500/30 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold">تعديل: {editing.full_name}</h3>
                  <button type="button" className="text-sm text-muted" onClick={() => setEditing(null)}>
                    إلغاء
                  </button>
                </div>
                <div>
                  <label className="mb-1 block text-sm">الاسم</label>
                  <input
                    className="input"
                    required
                    value={editForm.full_name}
                    onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm">البريد</label>
                  <input
                    className="input"
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm">الهاتف</label>
                  <input
                    className="input"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm">الدور</label>
                  <select
                    className="input"
                    value={editForm.role}
                    onChange={(e) => setEditForm({ ...editForm, role: e.target.value as UserRole })}
                  >
                    <option value="student">طالب</option>
                    <option value="regular">مستخدم</option>
                    <option value="brand_owner">صاحب براند</option>
                    <option value="admin">إدمن</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm">الجامعة</label>
                  <input
                    className="input"
                    value={editForm.university_name}
                    onChange={(e) => setEditForm({ ...editForm, university_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm">رقم الطالب</label>
                  <input
                    className="input"
                    value={editForm.student_id}
                    onChange={(e) => setEditForm({ ...editForm, student_id: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm">كلمة مرور جديدة (اختياري)</label>
                  <input
                    className="input"
                    type="password"
                    minLength={8}
                    placeholder="اتركها فاضية لو مش هتغير"
                    value={editForm.new_password}
                    onChange={(e) => setEditForm({ ...editForm, new_password: e.target.value })}
                  />
                </div>
                <button className="btn-primary w-full" disabled={busy === editing.id}>
                  {busy === editing.id ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                </button>
              </form>
            )}

            <div className="space-y-3">
              {!users.length && (
                <div className="card p-8 text-center text-muted">لا يوجد مستخدمين</div>
              )}
              {users.map((u) => (
                <article key={u.id} className="card space-y-2 p-4">
                  <div className="flex justify-between gap-2">
                    <div>
                      <p className="font-bold">{u.full_name}</p>
                      <p className="text-xs text-muted">{u.email}</p>
                      {(u.university_name || u.student_id) && (
                        <p className="text-xs text-faint">
                          {u.university_name} {u.student_id ? `· ${u.student_id}` : ''}
                        </p>
                      )}
                      {u.brand_name && (
                        <p className="mt-1 text-xs text-purple-500">
                          براند: {u.brand_name} ({u.brand_status})
                        </p>
                      )}
                    </div>
                    <span className="h-fit rounded-full bg-soft px-2 py-1 text-[11px] text-subtle">
                      {ROLE_AR[u.role] || u.role}
                    </span>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      className="btn-ghost flex-1 text-sm"
                      disabled={busy === u.id}
                      onClick={() => openEdit(u)}
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      className="btn-ghost flex-1 text-sm text-pink-500"
                      disabled={busy === u.id || u.id === meId}
                      onClick={() => deleteUser(u)}
                    >
                      حذف
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
