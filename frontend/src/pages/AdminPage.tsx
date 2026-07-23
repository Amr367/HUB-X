import { useCallback, useEffect, useState, type FormEvent, type ChangeEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { api } from '../api/client'
import type { Brand, User, UserRole, Bazaar, Workshop, RegisteredStudent, PromoCode } from '../api/types'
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
  pro_monthly_egp: number
  pro_monthly_base_egp?: number | null
  pro_monthly_badge?: string | null
  pro_quarterly_egp: number
  pro_quarterly_base_egp?: number | null
  pro_quarterly_badge?: string | null
  pro_yearly_egp: number
  pro_yearly_base_egp?: number | null
  pro_yearly_badge?: string | null
  premium_monthly_egp: number
  premium_monthly_base_egp?: number | null
  premium_monthly_badge?: string | null
  premium_quarterly_egp: number
  premium_quarterly_base_egp?: number | null
  premium_quarterly_badge?: string | null
  premium_yearly_egp: number
  premium_yearly_base_egp?: number | null
  premium_yearly_badge?: string | null
  admin_vodafone_cash?: string | null
  admin_instapay?: string | null
  is_free_trial_active?: boolean
  free_trial_days?: number
}

type AdminUser = User & {
  brand_name?: string | null
  brand_status?: string | null
  created_at?: string | null
}

const PLANS = [
  { days: 60, kind: 'free' as const, label: 'شهرين فري' },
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

const initialBazaarForm = {
  name: '',
  university: '',
  location: '',
  event_date: '',
  event_time: '',
  vendor_count: 0,
  cover_url: '',
  description: '',
}

const initialWorkshopForm = {
  title: '',
  instructor: '',
  mode: 'online' as 'online' | 'in_person',
  event_date: '',
  duration: '',
  price_egp: 0,
  cover_url: '',
  description: '',
}

const initialCreateUserForm = {
  full_name: '',
  email: '',
  password: '',
  role: 'admin' as UserRole,
  phone: '',
  university_name: '',
  student_id: '',
}

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth()
  const [tab, setTab] = useState<'subs' | 'sub_settings' | 'users' | 'bazaars' | 'workshops' | 'promo_codes'>('subs')
  const [rows, setRows] = useState<SubRow[]>([])
  const [filter, setFilter] = useState('pending_subscription')
  const [pricing, setPricing] = useState<Pricing>({
    brand_subscription_fee_egp: 299,
    pro_monthly_egp: 50,
    pro_quarterly_egp: 135,
    pro_yearly_egp: 500,
    premium_monthly_egp: 100,
    premium_quarterly_egp: 270,
    premium_yearly_egp: 1000,
    admin_vodafone_cash: '',
    admin_instapay: '',
    is_free_trial_active: true,
    free_trial_days: 60,
  })
  const [users, setUsers] = useState<AdminUser[]>([])
  const [userQ, setUserQ] = useState('')
  const [userRole, setUserRole] = useState('all')
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const [showCreateUser, setShowCreateUser] = useState(false)
  const [createUserForm, setCreateUserForm] = useState(initialCreateUserForm)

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
  const [busy, setBusy] = useState<number | null | string>(null)
  const [customDays, setCustomDays] = useState<Record<number, number>>({})

  // Registrations Modal State
  const [viewingRegistrationsTitle, setViewingRegistrationsTitle] = useState<string | null>(null)
  const [registeredStudents, setRegisteredStudents] = useState<RegisteredStudent[]>([])
  const [loadingRegistrations, setLoadingRegistrations] = useState(false)

  async function viewBazaarRegistrations(bazaarId: number, bazaarName: string) {
    setViewingRegistrationsTitle(`المسجلين في بازار: ${bazaarName}`)
    setLoadingRegistrations(true)
    try {
      const data = await api<RegisteredStudent[]>(`/api/admin/bazaars/${bazaarId}/registrations`)
      setRegisteredStudents(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر جلب المسجلين')
    } finally {
      setLoadingRegistrations(false)
    }
  }

  async function viewWorkshopBookings(workshopId: number, workshopTitle: string) {
    setViewingRegistrationsTitle(`المحجوز لهم في كورس: ${workshopTitle}`)
    setLoadingRegistrations(true)
    try {
      const data = await api<RegisteredStudent[]>(`/api/admin/workshops/${workshopId}/bookings`)
      setRegisteredStudents(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر جلب المحجوزين')
    } finally {
      setLoadingRegistrations(false)
    }
  }

  // Bazaars State
  const [bazaars, setBazaars] = useState<Bazaar[]>([])
  const [editingBazaar, setEditingBazaar] = useState<Bazaar | null>(null)
  const [showBazaarForm, setShowBazaarForm] = useState(false)
  const [bazaarForm, setBazaarForm] = useState(initialBazaarForm)
  const [uploadingBazaarCover, setUploadingBazaarCover] = useState(false)

  // Workshops State
  const [workshops, setWorkshops] = useState<Workshop[]>([])
  const [editingWorkshop, setEditingWorkshop] = useState<Workshop | null>(null)
  const [showWorkshopForm, setShowWorkshopForm] = useState(false)
  const [workshopForm, setWorkshopForm] = useState(initialWorkshopForm)
  const [uploadingWorkshopCover, setUploadingWorkshopCover] = useState(false)

  // Promo Codes State
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([])
  const [editingPromo, setEditingPromo] = useState<PromoCode | null>(null)
  const [showPromoForm, setShowPromoForm] = useState(false)
  const [promoForm, setPromoForm] = useState({
    code: '',
    discount_percent: 0,
    max_uses: '' as number | '',
    is_active: true,
  })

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

  const loadBazaars = useCallback(async () => {
    const list = await api<Bazaar[]>('/api/bazaars')
    setBazaars(list)
  }, [])

  const loadWorkshops = useCallback(async () => {
    const list = await api<Workshop[]>('/api/workshops')
    setWorkshops(list)
  }, [])

  const loadPromoCodes = useCallback(async () => {
    const list = await api<PromoCode[]>('/api/admin/promo-codes')
    setPromoCodes(list)
  }, [])

  const load = useCallback(async () => {
    setError('')
    try {
      if (tab === 'subs' || tab === 'sub_settings') await loadSubs()
      else if (tab === 'users') await loadUsers()
      else if (tab === 'bazaars') await loadBazaars()
      else if (tab === 'workshops') await loadWorkshops()
      else if (tab === 'promo_codes') await loadPromoCodes()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر التحميل')
    }
  }, [tab, loadSubs, loadUsers, loadBazaars, loadWorkshops, loadPromoCodes])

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

  async function cancelSubscription(brandId: number, brandName: string) {
    const ok = window.confirm(`هل أنت متاكد من إلغاء تفعيل اشتراك براند "${brandName}"؟`)
    if (!ok) return
    setBusy(brandId)
    setError('')
    try {
      await api(`/api/admin/subscriptions/${brandId}/cancel`, {
        method: 'POST',
      })
      setMsg(`تم إلغاء تفعيل اشتراك براند "${brandName}" بنجاح`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل إلغاء الاشتراك')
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

  async function saveNewUser(e: FormEvent) {
    e.preventDefault()
    setBusy('user-create')
    setError('')
    try {
      const body = {
        full_name: createUserForm.full_name,
        email: createUserForm.email,
        password: createUserForm.password,
        role: createUserForm.role,
        phone: createUserForm.phone || null,
        university_name: createUserForm.university_name || null,
        student_id: createUserForm.student_id || null,
      }
      await api('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      setMsg(`تم إنشاء حساب ${ROLE_AR[createUserForm.role] || createUserForm.role} جديد بنجاح`)
      setShowCreateUser(false)
      setCreateUserForm(initialCreateUserForm)
      await loadUsers()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل إنشاء المستخدم')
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

  // --- Bazaars Actions ---
  function openCreateBazaar() {
    setEditingBazaar(null)
    setBazaarForm(initialBazaarForm)
    setShowBazaarForm(true)
    setMsg('')
    setError('')
  }

  function openEditBazaar(b: Bazaar) {
    setEditingBazaar(b)
    setBazaarForm({
      name: b.name,
      university: b.university,
      location: b.location,
      event_date: b.event_date,
      event_time: b.event_time || '',
      vendor_count: b.vendor_count,
      cover_url: b.cover_url || '',
      description: b.description || '',
    })
    setShowBazaarForm(true)
    setMsg('')
    setError('')
  }

  async function handleBazaarCoverUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingBazaarCover(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await api<{ url: string }>('/api/uploads', {
        method: 'POST',
        body: fd,
      })
      setBazaarForm((prev) => ({ ...prev, cover_url: res.url }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل رفع الصورة')
    } finally {
      setUploadingBazaarCover(false)
    }
  }

  async function saveBazaar(e: FormEvent) {
    e.preventDefault()
    setBusy('bazaar-save')
    setError('')
    try {
      const payload = {
        name: bazaarForm.name,
        university: bazaarForm.university,
        location: bazaarForm.location,
        event_date: bazaarForm.event_date,
        event_time: bazaarForm.event_time.trim() ? bazaarForm.event_time : null,
        vendor_count: Number(bazaarForm.vendor_count),
        cover_url: bazaarForm.cover_url.trim() ? bazaarForm.cover_url : null,
        description: bazaarForm.description.trim() ? bazaarForm.description : null,
      }

      if (editingBazaar) {
        await api(`/api/bazaars/${editingBazaar.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
        setMsg('تم تعديل البازار بنجاح')
      } else {
        await api('/api/bazaars', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        setMsg('تم إضافة البازار بنجاح')
      }
      setShowBazaarForm(false)
      setEditingBazaar(null)
      await loadBazaars()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل حفظ البازار')
    } finally {
      setBusy(null)
    }
  }

  async function deleteBazaar(b: Bazaar) {
    const ok = window.confirm(`هل أنت تأكد من حذف بازار "${b.name}"؟`)
    if (!ok) return
    setBusy(`bazaar-${b.id}`)
    setError('')
    try {
      await api(`/api/bazaars/${b.id}`, { method: 'DELETE' })
      setMsg(`تم حذف البازار: ${b.name}`)
      await loadBazaars()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل حذف البازار')
    } finally {
      setBusy(null)
    }
  }

  // --- Workshops Actions ---
  function openCreateWorkshop() {
    setEditingWorkshop(null)
    setWorkshopForm(initialWorkshopForm)
    setShowWorkshopForm(true)
    setMsg('')
    setError('')
  }

  function openEditWorkshop(w: Workshop) {
    setEditingWorkshop(w)
    setWorkshopForm({
      title: w.title,
      instructor: w.instructor,
      mode: w.mode,
      event_date: w.event_date,
      duration: w.duration,
      price_egp: w.price_egp,
      cover_url: w.cover_url || '',
      description: w.description || '',
    })
    setShowWorkshopForm(true)
    setMsg('')
    setError('')
  }

  async function handleWorkshopCoverUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingWorkshopCover(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await api<{ url: string }>('/api/uploads', {
        method: 'POST',
        body: fd,
      })
      setWorkshopForm((prev) => ({ ...prev, cover_url: res.url }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل رفع الصورة')
    } finally {
      setUploadingWorkshopCover(false)
    }
  }

  async function saveWorkshop(e: FormEvent) {
    e.preventDefault()
    setBusy('workshop-save')
    setError('')
    try {
      const payload = {
        title: workshopForm.title,
        instructor: workshopForm.instructor,
        mode: workshopForm.mode,
        event_date: workshopForm.event_date,
        duration: workshopForm.duration,
        price_egp: Number(workshopForm.price_egp),
        cover_url: workshopForm.cover_url.trim() ? workshopForm.cover_url : null,
        description: workshopForm.description.trim() ? workshopForm.description : null,
      }

      if (editingWorkshop) {
        await api(`/api/workshops/${editingWorkshop.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
        setMsg('تم تعديل الكورس بنجاح')
      } else {
        await api('/api/workshops', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        setMsg('تم إضافة الكورس بنجاح')
      }
      setShowWorkshopForm(false)
      setEditingWorkshop(null)
      await loadWorkshops()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل حفظ الكورس')
    } finally {
      setBusy(null)
    }
  }

  async function deleteWorkshop(w: Workshop) {
    const ok = window.confirm(`هل أنت متاكد من حذف كورس "${w.title}"؟`)
    if (!ok) return
    setBusy(`workshop-${w.id}`)
    setError('')
    try {
      await api(`/api/workshops/${w.id}`, { method: 'DELETE' })
      setMsg(`تم حذف الكورس: ${w.title}`)
      await loadWorkshops()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل حذف الكورس')
    } finally {
      setBusy(null)
    }
  }

  // --- Promo Codes Actions ---
  function openCreatePromo() {
    setEditingPromo(null)
    setPromoForm({
      code: '',
      discount_percent: 0,
      max_uses: '',
      is_active: true,
    })
    setShowPromoForm(true)
    setMsg('')
    setError('')
  }

  function openEditPromo(p: PromoCode) {
    setEditingPromo(p)
    setPromoForm({
      code: p.code,
      discount_percent: p.discount_percent,
      max_uses: p.max_uses ?? '',
      is_active: p.is_active,
    })
    setShowPromoForm(true)
    setMsg('')
    setError('')
  }

  async function savePromoCode(e: FormEvent) {
    e.preventDefault()
    setBusy('promo-save')
    setError('')
    try {
      const payload = {
        code: promoForm.code.trim().toUpperCase(),
        discount_percent: Number(promoForm.discount_percent),
        max_uses: promoForm.max_uses === '' ? null : Number(promoForm.max_uses),
        is_active: promoForm.is_active,
      }

      if (editingPromo) {
        await api(`/api/admin/promo-codes/${editingPromo.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        setMsg('تم تعديل كود الخصم بنجاح')
      } else {
        await api('/api/admin/promo-codes', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        setMsg('تم إضافة كود الخصم بنجاح')
      }
      setShowPromoForm(false)
      setEditingPromo(null)
      await loadPromoCodes()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل الحفظ')
    } finally {
      setBusy(null)
    }
  }

  async function deletePromoCode(p: PromoCode) {
    const ok = window.confirm(`هل أنت متأكد من حذف الكود "${p.code}"؟`)
    if (!ok) return
    setBusy(`promo-${p.id}`)
    setError('')
    try {
      await api(`/api/admin/promo-codes/${p.id}`, { method: 'DELETE' })
      setMsg(`تم حذف الكود: ${p.code}`)
      await loadPromoCodes()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل الحذف')
    } finally {
      setBusy(null)
    }
  }

  const meId = user.id

  return (
    <div className="page px-4 pt-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-purple-500">لوحة الإدمن</p>
            <h1 className="text-2xl font-extrabold">إدارة المنصة</h1>
          </div>
          <Link to="/profile" className="text-sm text-muted">
            حسابي
          </Link>
        </div>

        <div className="mb-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => { setTab('subs'); setMsg(''); setError('') }}
            className={`flex-1 min-w-[120px] rounded-xl py-2.5 text-sm font-bold ${
              tab === 'subs' ? 'gradient-bg text-white' : 'bg-soft text-subtle'
            }`}
          >
            تفعيلات الاشتراكات
          </button>
          <button
            type="button"
            onClick={() => { setTab('sub_settings'); setMsg(''); setError('') }}
            className={`flex-1 min-w-[120px] rounded-xl py-2.5 text-sm font-bold ${
              tab === 'sub_settings' ? 'gradient-bg text-white' : 'bg-soft text-subtle'
            }`}
          >
            إعدادات الباقات
          </button>
          <button
            type="button"
            onClick={() => { setTab('users'); setMsg(''); setError('') }}
            className={`flex-1 min-w-[120px] rounded-xl py-2.5 text-sm font-bold ${
              tab === 'users' ? 'gradient-bg text-white' : 'bg-soft text-subtle'
            }`}
          >
            المستخدمين
          </button>
          <button
            type="button"
            onClick={() => { setTab('bazaars'); setMsg(''); setError('') }}
            className={`flex-1 min-w-[120px] rounded-xl py-2.5 text-sm font-bold ${
              tab === 'bazaars' ? 'gradient-bg text-white' : 'bg-soft text-subtle'
            }`}
          >
            البازارات
          </button>
          <button
            type="button"
            onClick={() => { setTab('workshops'); setMsg(''); setError('') }}
            className={`flex-1 min-w-[120px] rounded-xl py-2.5 text-sm font-bold ${
              tab === 'workshops' ? 'gradient-bg text-white' : 'bg-soft text-subtle'
            }`}
          >
            الكورسات والورش
          </button>
          <button
            type="button"
            onClick={() => { setTab('promo_codes'); setMsg(''); setError('') }}
            className={`flex-1 min-w-[120px] rounded-xl py-2.5 text-sm font-bold ${
              tab === 'promo_codes' ? 'gradient-bg text-white' : 'bg-soft text-subtle'
            }`}
          >
            أكواد الخصم
          </button>
        </div>

        {msg && <p className="mb-3 text-sm text-emerald-400">{msg}</p>}
        {error && <p className="mb-3 text-sm text-pink-400">{error}</p>}

        {/* Subscriptions Settings Tab */}
        {tab === 'sub_settings' && (
          <form onSubmit={saveSettings} className="card mb-5 space-y-3 p-4">
              <h2 className="font-bold">طرق استلام رسوم الاشتراك</h2>
              <p className="text-xs text-muted">الطالب هيحوّل على الأرقام دي قبل ما تفعّل حسابه</p>
              <div className="grid grid-cols-1 gap-4">
                {(
                  [
                    ['pro_monthly', 'Pro شهري'],
                    ['pro_quarterly', 'Pro ربع سنوي'],
                    ['pro_yearly', 'Pro سنوي'],
                    ['premium_monthly', 'Premium شهري'],
                    ['premium_quarterly', 'Premium ربع سنوي'],
                    ['premium_yearly', 'Premium سنوي'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="grid grid-cols-3 gap-2 border border-white/10 p-3 rounded bg-black/20">
                    <p className="col-span-3 font-bold text-sm text-purple-300">{label}</p>
                    <div>
                      <label className="mb-1 block text-xs">سعر البيع (ج.م)</label>
                      <input
                        className="input"
                        type="number"
                        min={0}
                        value={(pricing as any)[`${key}_egp`] || 0}
                        onChange={(e) => setPricing({ ...pricing, [`${key}_egp`]: Number(e.target.value) })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs">السعر الأساسي (شطب)</label>
                      <input
                        className="input"
                        type="number"
                        min={0}
                        value={(pricing as any)[`${key}_base_egp`] || ''}
                        onChange={(e) => setPricing({ ...pricing, [`${key}_base_egp`]: e.target.value ? Number(e.target.value) : null })}
                        placeholder="اختياري"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs">نص الخصم (Badge)</label>
                      <input
                        className="input"
                        type="text"
                        value={(pricing as any)[`${key}_badge`] || ''}
                        onChange={(e) => setPricing({ ...pricing, [`${key}_badge`]: e.target.value })}
                        placeholder="مثال: خصم 10%"
                      />
                    </div>
                  </div>
                ))}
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
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="freeTrialActive"
                  className="h-4 w-4"
                  checked={pricing.is_free_trial_active ?? true}
                  onChange={(e) => setPricing({ ...pricing, is_free_trial_active: e.target.checked })}
                />
                <label htmlFor="freeTrialActive" className="text-sm font-bold">تفعيل الباقة المجانية (للمسجلين الجدد)</label>
              </div>
              <div>
                <label className="mb-1 block text-sm">مدة الباقة المجانية (بالأيام)</label>
                <input
                  className="input"
                  type="number"
                  min="1"
                  value={pricing.free_trial_days || 60}
                  onChange={(e) => setPricing({ ...pricing, free_trial_days: Number(e.target.value) })}
                  disabled={!pricing.is_free_trial_active}
                />
              </div>
              <button className="btn-primary w-full">حفظ الإعدادات</button>
            </form>
        )}

        {/* Tab 1: Subscriptions */}
        {tab === 'subs' && (
          <>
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
                      <p className="text-xs text-muted">
                        الباقة: <span className="font-semibold text-purple-400">{brand.subscription_plan || 'غير محدد'}</span>
                      </p>
                      <p className="text-xs text-muted mt-1">
                        السعر: {brand.subscription_fee_egp ?? '—'} ج.م
                      </p>
                      <p className="text-xs text-muted mt-1">
                        طريقة الدفع: {brand.subscription_payment_method || 'غير محدد'}
                      </p>
                      {brand.subscription_transfer_number && (
                        <p className="text-xs text-muted mt-1">
                          الرقم المحول منه: <span className="font-mono text-purple-400">{brand.subscription_transfer_number}</span>
                        </p>
                      )}
                      {brand.subscription_payment_proof_url && (
                        <div className="mt-2">
                          <p className="text-xs text-muted mb-1">صورة التحويل:</p>
                          <a href={brand.subscription_payment_proof_url} target="_blank" rel="noreferrer">
                            <img src={brand.subscription_payment_proof_url} alt="إثبات الدفع" className="h-24 w-auto object-contain rounded border border-white/10" />
                          </a>
                        </div>
                      )}
                      {brand.subscription_note && (
                        <p className="mt-1 rounded bg-soft p-2 text-xs text-subtle">
                          ملاحظة الدفع: {brand.subscription_note}
                        </p>
                      )}
                      <p className="mt-1 text-xs font-semibold text-purple-400">
                        الانتهاء الحالي: {formatExpiry(brand.subscription_expires_at)}
                        {left !== null && ` (${left} يوم متبقي)`}
                      </p>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-white/5">
                      <p className="text-xs font-bold text-subtle">تفعيل سريع:</p>
                      <div className="flex flex-wrap gap-2">
                        {PLANS.map((plan) => (
                          <button
                            key={plan.days}
                            type="button"
                            className="btn-ghost flex-1 text-xs py-1.5"
                            disabled={busy === brand.id}
                            onClick={() =>
                              grant(
                                brand.id,
                                plan.days,
                                plan.kind,
                                brand.status === 'active' ? 'renew' : 'activate',
                                false,
                              )
                            }
                          >
                            {plan.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="number"
                          className="input !py-1 text-xs w-24"
                          placeholder="عدد الأيام"
                          min={1}
                          max={3650}
                          value={custom}
                          onChange={(e) =>
                            setCustomDays({
                              ...customDays,
                              [brand.id]: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                        />
                        <button
                          type="button"
                          className="btn-primary flex-1 text-xs py-1.5"
                          disabled={busy === brand.id}
                          onClick={() =>
                            grant(
                              brand.id,
                              custom,
                              'paid',
                              brand.status === 'active' ? 'renew' : 'activate',
                              true,
                            )
                          }
                        >
                          تفعيل {custom} يوم (إضافة)
                        </button>
                      </div>

                      {brand.status === 'active' && (
                        <button
                          type="button"
                          className="btn-ghost w-full text-xs py-1.5 text-pink-500 font-bold border border-pink-500/30 hover:bg-pink-500/10 mt-2"
                          disabled={busy === brand.id}
                          onClick={() => cancelSubscription(brand.id, brand.name)}
                        >
                          ⛔ إلغاء تفعيل الاشتراك الآن
                        </button>
                      )}
                    </div>

                  </article>
                )
              })}
            </div>
          </>
        )}

        {/* Tab 2: Users */}
        {tab === 'users' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-lg">إدارة المستخدمين والأدمن</h2>
              <button
                type="button"
                onClick={() => {
                  setShowCreateUser(!showCreateUser)
                  setEditing(null)
                  setMsg('')
                  setError('')
                }}
                className="btn-primary text-xs px-4 py-2"
              >
                {showCreateUser ? 'إلغاء' : '+ إضافة إدمن / مستخدم جديد'}
              </button>
            </div>

            {showCreateUser && (
              <form onSubmit={saveNewUser} className="card space-y-3 p-4 border border-purple-500/30">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <h3 className="font-bold text-purple-400">إضافة إدمن أو مستخدم جديد</h3>
                  <button
                    type="button"
                    className="text-xs text-muted"
                    onClick={() => setShowCreateUser(false)}
                  >
                    إلغاء
                  </button>
                </div>
                <div>
                  <label className="mb-1 block text-sm">الاسم الكامل *</label>
                  <input
                    className="input"
                    value={createUserForm.full_name}
                    onChange={(e) => setCreateUserForm({ ...createUserForm, full_name: e.target.value })}
                    placeholder="مثال: د. أحمد علي"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-sm">البريد الإلكتروني *</label>
                    <input
                      className="input"
                      type="email"
                      value={createUserForm.email}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, email: e.target.value })}
                      placeholder="admin2@students.cu.edu.eg"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm">كلمة المرور *</label>
                    <input
                      className="input"
                      type="password"
                      minLength={8}
                      value={createUserForm.password}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, password: e.target.value })}
                      placeholder="كلمة مرور مكونة من 8 خانات على الأقل"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-sm">الدور / الصلاحية *</label>
                    <select
                      className="input font-bold text-purple-400"
                      value={createUserForm.role}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, role: e.target.value as UserRole })}
                    >
                      <option value="admin">إدمن (Admin)</option>
                      <option value="student">طالب (Student)</option>
                      <option value="brand_owner">صاحب براند (Brand Owner)</option>
                      <option value="regular">مستخدم عادي (Regular)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm">رقم الهاتف (اختياري)</label>
                    <input
                      className="input"
                      value={createUserForm.phone}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, phone: e.target.value })}
                      placeholder="01012345678"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-sm">الجامعة (اختياري)</label>
                    <input
                      className="input"
                      value={createUserForm.university_name}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, university_name: e.target.value })}
                      placeholder="جامعة القاهرة"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm">رقم الطالب (اختياري)</label>
                    <input
                      className="input"
                      value={createUserForm.student_id}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, student_id: e.target.value })}
                      placeholder="2024101"
                    />
                  </div>
                </div>

                <button className="btn-primary w-full" disabled={busy === 'user-create'}>
                  {busy === 'user-create' ? 'جاري الإنشاء...' : 'إنشاء الحساب'}
                </button>
              </form>
            )}

            <div className="mb-4 space-y-3">

              <input
                className="input"
                placeholder="بحث بالاسم أو البريد..."
                value={userQ}
                onChange={(e) => setUserQ(e.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                {[
                  ['all', 'الكل'],
                  ['student', 'طالب'],
                  ['brand_owner', 'صاحب براند'],
                  ['regular', 'مستخدم'],
                  ['admin', 'إدمن'],
                ].map(([r, label]) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setUserRole(r)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                      userRole === r ? 'gradient-bg text-white' : 'bg-soft text-subtle'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {editing && (
              <form onSubmit={saveUser} className="card mb-5 space-y-3 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold">تعديل المستخدم #{editing.id}</h3>
                  <button
                    type="button"
                    className="text-xs text-muted"
                    onClick={() => setEditing(null)}
                  >
                    إلغاء
                  </button>
                </div>
                <div>
                  <label className="mb-1 block text-sm">الاسم</label>
                  <input
                    className="input"
                    value={editForm.full_name}
                    onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm">البريد</label>
                  <input
                    className="input"
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    required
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

        {/* Tab 3: Bazaars */}
        {tab === 'bazaars' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-lg">إدارة البازارات</h2>
              <button
                type="button"
                onClick={openCreateBazaar}
                className="btn-primary text-xs px-4 py-2"
              >
                + إضافة بازار جديد
              </button>
            </div>

            {showBazaarForm && (
              <form onSubmit={saveBazaar} className="card space-y-3 p-4">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <h3 className="font-bold">
                    {editingBazaar ? `تعديل بازار: ${editingBazaar.name}` : 'إضافة بازار جديد'}
                  </h3>
                  <button
                    type="button"
                    className="text-xs text-muted"
                    onClick={() => setShowBazaarForm(false)}
                  >
                    إلغاء
                  </button>
                </div>

                <div>
                  <label className="mb-1 block text-sm">اسم البازار *</label>
                  <input
                    className="input"
                    value={bazaarForm.name}
                    onChange={(e) => setBazaarForm({ ...bazaarForm, name: e.target.value })}
                    placeholder="مثال: بازار جامعة القاهرة الربيعي"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-sm">الجامعة / المنظم *</label>
                    <input
                      className="input"
                      value={bazaarForm.university}
                      onChange={(e) => setBazaarForm({ ...bazaarForm, university: e.target.value })}
                      placeholder="جامعة القاهرة"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm">المكان والتفاصيل *</label>
                    <input
                      className="input"
                      value={bazaarForm.location}
                      onChange={(e) => setBazaarForm({ ...bazaarForm, location: e.target.value })}
                      placeholder="الساحة الرئيسية أمام قبة الجامعة"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-sm">تاريخ الفعالية *</label>
                    <input
                      type="date"
                      className="input"
                      value={bazaarForm.event_date}
                      onChange={(e) => setBazaarForm({ ...bazaarForm, event_date: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm">وقت الفعالية (اختياري)</label>
                    <input
                      type="time"
                      className="input"
                      value={bazaarForm.event_time}
                      onChange={(e) => setBazaarForm({ ...bazaarForm, event_time: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm">عدد العارضين المتوقع</label>
                    <input
                      type="number"
                      min={0}
                      className="input"
                      value={bazaarForm.vendor_count}
                      onChange={(e) => setBazaarForm({ ...bazaarForm, vendor_count: Number(e.target.value) })}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-sm">صورة الغلاف</label>
                  <div className="flex gap-2 items-center">
                    <input
                      className="input flex-1 text-xs"
                      value={bazaarForm.cover_url}
                      onChange={(e) => setBazaarForm({ ...bazaarForm, cover_url: e.target.value })}
                      placeholder="رابط الصورة أو قم بالرفع من الموبايل/الكمبيوتر"
                    />
                    <label className="btn-ghost text-xs cursor-pointer px-3 py-2 whitespace-nowrap">
                      {uploadingBazaarCover ? 'جاري الرفع...' : 'رفع صورة'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleBazaarCoverUpload}
                        disabled={uploadingBazaarCover}
                      />
                    </label>
                  </div>
                  {bazaarForm.cover_url && (
                    <img
                      src={bazaarForm.cover_url}
                      alt="Cover Preview"
                      className="mt-2 h-24 w-full object-cover rounded-lg"
                    />
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-sm">وصف البازار</label>
                  <textarea
                    className="input min-h-[80px]"
                    value={bazaarForm.description}
                    onChange={(e) => setBazaarForm({ ...bazaarForm, description: e.target.value })}
                    placeholder="اكتب وصفاً مختصراً للبازار والأنشطة المقامة به..."
                  />
                </div>

                <button
                  className="btn-primary w-full"
                  disabled={busy === 'bazaar-save' || uploadingBazaarCover}
                >
                  {busy === 'bazaar-save' ? 'جاري الحفظ...' : editingBazaar ? 'حفظ التعديلات' : 'إنشاء البازار'}
                </button>
              </form>
            )}

            <div className="space-y-3">
              {!bazaars.length && (
                <div className="card p-8 text-center text-muted">لا توجد بازارات مضافة بعد</div>
              )}
              {bazaars.map((b) => (
                <article key={b.id} className="card p-4 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
                  <div className="flex gap-3 items-center">
                    {b.cover_url && (
                      <img src={b.cover_url} alt={b.name} className="w-16 h-16 rounded-xl object-cover" />
                    )}
                    <div>
                      <h4 className="font-bold text-base">{b.name}</h4>
                      <p className="text-xs text-muted">
                        {b.university} · {b.location}
                      </p>
                      <p className="text-xs text-purple-400 mt-0.5">
                        التاريخ: {b.event_date} {b.event_time ? `· ${b.event_time}` : ''} | العارضين: {b.vendor_count}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 w-full sm:w-auto border-t sm:border-t-0 pt-2 sm:pt-0 border-white/5">
                    <button
                      type="button"
                      className="btn-ghost flex-1 sm:flex-none text-xs px-3 py-1.5 text-purple-400 font-bold border border-purple-500/30"
                      onClick={() => viewBazaarRegistrations(b.id, b.name)}
                    >
                      👥 المسجلين
                    </button>
                    <button
                      type="button"
                      className="btn-ghost flex-1 sm:flex-none text-xs px-3 py-1.5"
                      onClick={() => openEditBazaar(b)}
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      className="btn-ghost flex-1 sm:flex-none text-xs px-3 py-1.5 text-pink-500"
                      disabled={busy === `bazaar-${b.id}`}
                      onClick={() => deleteBazaar(b)}
                    >
                      حذف
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* Tab 4: Workshops / Courses */}
        {tab === 'workshops' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-lg">إدارة الكورسات والورش</h2>
              <button
                type="button"
                onClick={openCreateWorkshop}
                className="btn-primary text-xs px-4 py-2"
              >
                + إضافة كورس جديد
              </button>
            </div>

            {showWorkshopForm && (
              <form onSubmit={saveWorkshop} className="card space-y-3 p-4">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <h3 className="font-bold">
                    {editingWorkshop ? `تعديل كورس: ${editingWorkshop.title}` : 'إضافة كورس جديد'}
                  </h3>
                  <button
                    type="button"
                    className="text-xs text-muted"
                    onClick={() => setShowWorkshopForm(false)}
                  >
                    إلغاء
                  </button>
                </div>

                <div>
                  <label className="mb-1 block text-sm">عنوان الكورس / الورشة *</label>
                  <input
                    className="input"
                    value={workshopForm.title}
                    onChange={(e) => setWorkshopForm({ ...workshopForm, title: e.target.value })}
                    placeholder="مثال: أساسيات التسويق الرقمي للبراندات"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-sm">اسم المحاضر / المدرب *</label>
                    <input
                      className="input"
                      value={workshopForm.instructor}
                      onChange={(e) => setWorkshopForm({ ...workshopForm, instructor: e.target.value })}
                      placeholder="د. أحمد محمود"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm">نوع الحضور *</label>
                    <select
                      className="input"
                      value={workshopForm.mode}
                      onChange={(e) => setWorkshopForm({ ...workshopForm, mode: e.target.value as 'online' | 'in_person' })}
                    >
                      <option value="online">أونلاين (Online)</option>
                      <option value="in_person">حضوري (In-Person)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1 block text-sm">تاريخ الكورس *</label>
                    <input
                      type="date"
                      className="input"
                      value={workshopForm.event_date}
                      onChange={(e) => setWorkshopForm({ ...workshopForm, event_date: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm">مدة الكورس *</label>
                    <input
                      className="input"
                      value={workshopForm.duration}
                      onChange={(e) => setWorkshopForm({ ...workshopForm, duration: e.target.value })}
                      placeholder="مثال: 3 ساعات / يومين"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm">السعر (ج.م) *</label>
                    <input
                      type="number"
                      min={0}
                      className="input"
                      value={workshopForm.price_egp}
                      onChange={(e) => setWorkshopForm({ ...workshopForm, price_egp: Number(e.target.value) })}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-sm">صورة غلاف الكورس</label>
                  <div className="flex gap-2 items-center">
                    <input
                      className="input flex-1 text-xs"
                      value={workshopForm.cover_url}
                      onChange={(e) => setWorkshopForm({ ...workshopForm, cover_url: e.target.value })}
                      placeholder="رابط الصورة أو قم بالرفع"
                    />
                    <label className="btn-ghost text-xs cursor-pointer px-3 py-2 whitespace-nowrap">
                      {uploadingWorkshopCover ? 'جاري الرفع...' : 'رفع صورة'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleWorkshopCoverUpload}
                        disabled={uploadingWorkshopCover}
                      />
                    </label>
                  </div>
                  {workshopForm.cover_url && (
                    <img
                      src={workshopForm.cover_url}
                      alt="Cover Preview"
                      className="mt-2 h-24 w-full object-cover rounded-lg"
                    />
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-sm">وصف الكورس ومحتواه</label>
                  <textarea
                    className="input min-h-[80px]"
                    value={workshopForm.description}
                    onChange={(e) => setWorkshopForm({ ...workshopForm, description: e.target.value })}
                    placeholder="اكتب المحاور الرئيسية للكورس والاستفادة المتوقعة..."
                  />
                </div>

                <button
                  className="btn-primary w-full"
                  disabled={busy === 'workshop-save' || uploadingWorkshopCover}
                >
                  {busy === 'workshop-save' ? 'جاري الحفظ...' : editingWorkshop ? 'حفظ التعديلات' : 'إنشاء الكورس'}
                </button>
              </form>
            )}

            <div className="space-y-3">
              {!workshops.length && (
                <div className="card p-8 text-center text-muted">لا توجد كورسات مضافة بعد</div>
              )}
              {workshops.map((w) => (
                <article key={w.id} className="card p-4 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
                  <div className="flex gap-3 items-center">
                    {w.cover_url && (
                      <img src={w.cover_url} alt={w.title} className="w-16 h-16 rounded-xl object-cover" />
                    )}
                    <div>
                      <h4 className="font-bold text-base">{w.title}</h4>
                      <p className="text-xs text-muted">
                        المحاضر: {w.instructor} · النوع: {w.mode === 'online' ? 'أونلاين' : 'حضوري'}
                      </p>
                      <p className="text-xs text-purple-400 mt-0.5">
                        التاريخ: {w.event_date} | المدة: {w.duration} | السعر: <Price value={w.price_egp} />
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 w-full sm:w-auto border-t sm:border-t-0 pt-2 sm:pt-0 border-white/5">
                    <button
                      type="button"
                      className="btn-ghost flex-1 sm:flex-none text-xs px-3 py-1.5 text-purple-400 font-bold border border-purple-500/30"
                      onClick={() => viewWorkshopBookings(w.id, w.title)}
                    >
                      👥 المحجوزين
                    </button>
                    <button
                      type="button"
                      className="btn-ghost flex-1 sm:flex-none text-xs px-3 py-1.5"
                      onClick={() => openEditWorkshop(w)}
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      className="btn-ghost flex-1 sm:flex-none text-xs px-3 py-1.5 text-pink-500"
                      disabled={busy === `workshop-${w.id}`}
                      onClick={() => deleteWorkshop(w)}
                    >
                      حذف
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
        {/* Tab 5: Promo Codes */}
        {tab === 'promo_codes' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-lg">أكواد الخصم</h2>
              <button
                type="button"
                onClick={openCreatePromo}
                className="btn-primary text-xs px-4 py-2"
              >
                + إضافة كود خصم جديد
              </button>
            </div>

            {showPromoForm && (
              <form onSubmit={savePromoCode} className="card space-y-3 p-4 border border-purple-500/30">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <h3 className="font-bold text-purple-400">
                    {editingPromo ? 'تعديل كود الخصم' : 'إضافة كود خصم جديد'}
                  </h3>
                  <button
                    type="button"
                    className="text-xs text-muted"
                    onClick={() => setShowPromoForm(false)}
                  >
                    إلغاء
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-sm">الكود (مثال: STUDENT20) *</label>
                    <input
                      className="input uppercase"
                      value={promoForm.code}
                      onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm">نسبة الخصم (%) *</label>
                    <input
                      className="input"
                      type="number"
                      min={0}
                      max={100}
                      step={0.1}
                      value={promoForm.discount_percent}
                      onChange={(e) => setPromoForm({ ...promoForm, discount_percent: Number(e.target.value) })}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-sm">الحد الأقصى للاستخدام (اختياري)</label>
                    <input
                      className="input"
                      type="number"
                      min={1}
                      value={promoForm.max_uses}
                      onChange={(e) => setPromoForm({ ...promoForm, max_uses: e.target.value ? Number(e.target.value) : '' })}
                      placeholder="أتركه فارغاً للاستخدام غير المحدود"
                    />
                  </div>
                  <div className="flex items-center gap-2 pt-6">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-line bg-dark/50 accent-purple-500"
                      checked={promoForm.is_active}
                      onChange={(e) => setPromoForm({ ...promoForm, is_active: e.target.checked })}
                      id="promo-active"
                    />
                    <label htmlFor="promo-active" className="text-sm font-bold text-purple-300">
                      مفعل وقابل للاستخدام
                    </label>
                  </div>
                </div>
                <button className="btn-primary w-full" disabled={busy === 'promo-save'}>
                  {busy === 'promo-save' ? 'جاري الحفظ...' : 'حفظ الكود'}
                </button>
              </form>
            )}

            <div className="space-y-3">
              {!promoCodes.length && (
                <div className="card p-8 text-center text-muted">لا توجد أكواد خصم</div>
              )}
              {promoCodes.map((p) => (
                <article key={p.id} className="card p-4 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
                  <div>
                    <h4 className="font-bold text-lg font-mono text-purple-400">{p.code}</h4>
                    <p className="text-sm">خصم: {p.discount_percent}%</p>
                    <p className="text-xs text-muted mt-1">
                      تم استخدامه: {p.used_count} مرة {p.max_uses ? `/ ${p.max_uses}` : ''}
                    </p>
                    <p className="text-xs font-bold mt-1">
                      {p.is_active ? <span className="text-emerald-400">مفعل</span> : <span className="text-pink-500">معطل</span>}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn-ghost text-xs px-4"
                      onClick={() => openEditPromo(p)}
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      className="btn-ghost text-xs px-4 text-pink-500"
                      disabled={busy === `promo-${p.id}`}
                      onClick={() => deletePromoCode(p)}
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

      {/* Registered Students Modal */}
      {viewingRegistrationsTitle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card w-full max-w-2xl max-h-[85vh] flex flex-col p-5 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
              <div>
                <h3 className="font-bold text-lg">{viewingRegistrationsTitle}</h3>
                <p className="text-xs text-purple-400 mt-0.5">إجمالي المسجلين: {registeredStudents.length} طالب</p>
              </div>
              <button
                type="button"
                onClick={() => setViewingRegistrationsTitle(null)}
                className="text-muted hover:text-white p-1 text-sm font-bold"
              >
                ✕ إغلاق
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-3 pe-1">
              {loadingRegistrations ? (
                <p className="py-8 text-center text-muted">جاري التحميل...</p>
              ) : !registeredStudents.length ? (
                <p className="py-8 text-center text-faint">لا يوجد طلاب مسجلين بعد في هذه الفعالية.</p>
              ) : (
                <div className="space-y-2">
                  {registeredStudents.map((s, idx) => (
                    <div key={idx} className="rounded-xl border border-line bg-soft p-3 text-sm space-y-1">
                      <div className="flex justify-between items-center">
                        <p className="font-bold text-white">{idx + 1}. {s.full_name}</p>
                        {s.payment_method && (
                          <span className="text-xs px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono">
                            طريقة الدفع: {s.payment_method}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-subtle pt-1">
                        <p>✉️ <strong>البريد:</strong> {s.email}</p>
                        <p>📞 <strong>الهاتف:</strong> {s.phone || 'غير مدخل'}</p>
                        <p>🎓 <strong>الجامعة:</strong> {s.university_name || 'غير مدخلة'}</p>
                        <p>📅 <strong>التاريخ:</strong> {new Date(s.registered_at).toLocaleDateString('ar-EG')}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

