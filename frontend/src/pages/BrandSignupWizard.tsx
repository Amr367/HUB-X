import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, setToken } from '../api/client'
import type { Brand, PaymentMethod, User } from '../api/types'
import { Price } from '../components/ui'
import { useAuth } from '../context/AuthContext'

const CATEGORIES = [
  { id: 'cosmetics', label: 'مستحضرات' },
  { id: 'clothing', label: 'ملابس' },
  { id: 'accessories', label: 'إكسسوارات' },
  { id: 'shoes', label: 'أحذية' },
  { id: 'bags', label: 'شنط' },
  { id: 'food', label: 'أكل ومشروبات' },
  { id: 'other', label: 'أخرى' },
]

const steps = ['بياناتك', 'البراند', 'ادفع للإدمن', 'مراجعة']

type Pricing = {
  brand_subscription_fee_egp: number
  admin_vodafone_cash?: string | null
  admin_instapay?: string | null
}

export default function BrandSignupWizard() {
  const [step, setStep] = useState(0)
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [pricing, setPricing] = useState<Pricing | null>(null)
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    password_confirm: '',
    university_name: '',
    student_id: '',
    brand_name: '',
    brand_category: 'cosmetics',
    about: '',
    location: '',
    subscription_payment_method: 'vodafone_cash' as PaymentMethod,
    subscription_note: '',
  })
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const progress = useMemo(() => ((step + 1) / steps.length) * 100, [step])

  useEffect(() => {
    api<Pricing>('/api/subscriptions/pricing').then(setPricing).catch(() => {})
  }, [])

  async function uploadLogo(file: File) {
    setUploading(true)
    try {
      setLogoUrl(URL.createObjectURL(file))
      ;(window as unknown as { __xhubLogoFile?: File }).__xhubLogoFile = file
    } finally {
      setUploading(false)
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (step < 3) {
      setStep(step + 1)
      return
    }
    setLoading(true)
    setError('')
    try {
      const file = (window as unknown as { __xhubLogoFile?: File }).__xhubLogoFile
      const res = await api<{
        access_token: string
        brand: Brand
        user: User
        qr_url: string
        brand_page_url: string
      }>('/api/auth/register/brand-owner', {
        method: 'POST',
        body: JSON.stringify(form),
      })
      setToken(res.access_token)
      let brand = res.brand
      if (file) {
        const fd = new FormData()
        fd.append('file', file)
        try {
          const up = await api<{ url: string }>('/api/uploads', { method: 'POST', body: fd })
          brand = await api<Brand>('/api/brands/me', {
            method: 'PATCH',
            body: JSON.stringify({ logo_url: up.url }),
          })
        } catch {
          /* optional */
        }
      }
      await refresh()
      navigate('/brand-success', { state: { brand, qr_url: res.qr_url } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل التسجيل')
    } finally {
      setLoading(false)
    }
  }

  const payTo =
    form.subscription_payment_method === 'vodafone_cash'
      ? pricing?.admin_vodafone_cash
      : pricing?.admin_instapay

  return (
    <div className="page px-5 pt-8">
      <div className="mx-auto max-w-md">
        <Link to="/onboarding" className="text-sm text-muted">← رجوع</Link>
        <h1 className="mt-3 text-2xl font-extrabold">اشتراك صاحب براند</h1>
        <p className="text-sm text-muted">تدفع رسوم الاشتراك للإدمن، وبعد التأكيد يشتغل حسابك</p>

        <div className="mt-5 mb-2 flex justify-between gap-1 text-[10px] text-muted sm:text-xs">
          {steps.map((s, i) => (
            <span key={s} className={i <= step ? 'text-pink-500 font-semibold' : ''}>{s}</span>
          ))}
        </div>
        <div className="mb-6 h-2 overflow-hidden rounded-full bg-soft-strong">
          <div className="h-full gradient-bg transition-all" style={{ width: `${progress}%` }} />
        </div>

        <form onSubmit={onSubmit} className="card space-y-3 p-5">
          {step === 0 && (
            <>
              <Field label="الاسم الكامل" value={form.full_name} onChange={(v) => setForm({ ...form, full_name: v })} required />
              <Field label="البريد الجامعي" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} required placeholder="name@students.cu.edu.eg" />
              <Field label="كلمة المرور" type="password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} required />
              <Field label="تأكيد كلمة المرور" type="password" value={form.password_confirm} onChange={(v) => setForm({ ...form, password_confirm: v })} required />
              <Field label="اسم الجامعة" value={form.university_name} onChange={(v) => setForm({ ...form, university_name: v })} required />
              <Field label="الرقم الجامعي" value={form.student_id} onChange={(v) => setForm({ ...form, student_id: v })} required />
            </>
          )}

          {step === 1 && (
            <>
              <Field label="اسم البراند" value={form.brand_name} onChange={(v) => setForm({ ...form, brand_name: v })} required />
              <div>
                <label className="mb-1 block text-sm">فئة البراند</label>
                <select className="input" value={form.brand_category} onChange={(e) => setForm({ ...form, brand_category: e.target.value })}>
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </div>
              <Field label="الموقع" value={form.location} onChange={(v) => setForm({ ...form, location: v })} />
              <div>
                <label className="mb-1 block text-sm">نبذة</label>
                <textarea className="input min-h-20" value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-sm">شعار</label>
                <input type="file" accept="image/*" className="text-sm" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo(f) }} />
                {uploading && <p className="text-xs text-muted">...</p>}
                {logoUrl && <img src={logoUrl} alt="" className="mt-2 h-16 w-16 rounded-full object-cover" />}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="rounded-xl bg-purple-500/10 p-4 text-sm">
                <p className="font-bold text-purple-200">رسوم اشتراك صاحب براند</p>
                <p className="mt-1 text-lg"><Price value={pricing?.brand_subscription_fee_egp ?? 299} /></p>
                <p className="mt-2 text-xs text-muted">حوّل المبلغ للإدمن، وبعد ما يؤكد التحويل هنشغّل حسابك كصاحب براند</p>
              </div>
              <label className={`card flex cursor-pointer gap-3 p-4 ${form.subscription_payment_method === 'vodafone_cash' ? 'ring-2 ring-purple-500' : ''}`}>
                <input type="radio" checked={form.subscription_payment_method === 'vodafone_cash'} onChange={() => setForm({ ...form, subscription_payment_method: 'vodafone_cash' })} />
                <div>
                  <p className="font-bold">فودافون كاش</p>
                  <p className="font-mono text-pink-500">{pricing?.admin_vodafone_cash || '—'}</p>
                </div>
              </label>
              <label className={`card flex cursor-pointer gap-3 p-4 ${form.subscription_payment_method === 'instapay' ? 'ring-2 ring-purple-500' : ''}`}>
                <input type="radio" checked={form.subscription_payment_method === 'instapay'} onChange={() => setForm({ ...form, subscription_payment_method: 'instapay' })} />
                <div>
                  <p className="font-bold">InstaPay</p>
                  <p className="font-mono text-pink-500">{pricing?.admin_instapay || '—'}</p>
                </div>
              </label>
              <Field label="ملاحظة التحويل (اختياري)" value={form.subscription_note} onChange={(v) => setForm({ ...form, subscription_note: v })} placeholder="اسم المحوّل / آخر 4 أرقام" />
            </>
          )}

          {step === 3 && (
            <div className="space-y-2 text-sm">
              <Row label="الاسم" value={form.full_name} />
              <Row label="البريد" value={form.email} />
              <Row label="البراند" value={form.brand_name} />
              <Row label="الرسوم" value={`${pricing?.brand_subscription_fee_egp ?? 299} ج.م`} />
              <Row label="طريقة الدفع" value={form.subscription_payment_method === 'vodafone_cash' ? 'فودافون كاش' : 'InstaPay'} />
              <Row label="حوّلت إلى" value={payTo || '—'} />
            </div>
          )}

          {error && <p className="text-sm text-pink-400">{error}</p>}
          <div className="flex gap-2 pt-2">
            {step > 0 && (
              <button type="button" className="btn-ghost flex-1" onClick={() => setStep(step - 1)}>السابق</button>
            )}
            <button type="submit" className="btn-primary flex-1" disabled={loading}>
              {step < 3 ? 'التالي' : loading ? 'جاري الإرسال...' : 'تأكيد وإرسال الطلب'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function Field({
  label, value, onChange, type = 'text', required, placeholder,
}: {
  label: string; value: string; onChange: (v: string) => void; type?: string; required?: boolean; placeholder?: string
}) {
  return (
    <div>
      <label className="mb-1 block text-sm text-subtle">{label}</label>
      <input className="input" type={type} value={value} required={required} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-line py-2">
      <span className="text-muted">{label}</span>
      <span className="font-semibold text-left break-all">{value}</span>
    </div>
  )
}
