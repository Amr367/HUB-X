import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, setToken } from '../api/client'
import type { Brand, PaymentMethod, User } from '../api/types'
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

const PlanPrice = ({ egp, base, badge }: { egp?: number, base?: number | null, badge?: string | null }) => (
  <div className="flex items-center gap-2 mt-1">
    <p className="font-mono text-sm text-pink-500">{egp} ج.م</p>
    {base ? <span className="line-through text-xs text-muted">{base}</span> : null}
    {badge ? <span className="bg-pink-500 text-white text-[10px] px-1.5 py-0.5 rounded font-bold">{badge}</span> : null}
  </div>
)

export default function BrandSignupWizard() {
  const [step, setStep] = useState(0)
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  const [proofUrl, setProofUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadingProof, setUploadingProof] = useState(false)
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
    subscription_plan: 'free',
    subscription_payment_method: 'vodafone_cash' as PaymentMethod,
    subscription_transfer_number: '',
    subscription_note: '',
  })
  const { user, refresh } = useAuth()
  const navigate = useNavigate()
  const progress = useMemo(() => ((step + 1) / steps.length) * 100, [step])

  useEffect(() => {
    api<Pricing>('/api/subscriptions/pricing').then(p => {
      setPricing(p)
      if (p.is_free_trial_active === false && form.subscription_plan === 'free') {
        setForm(f => ({ ...f, subscription_plan: 'pro_monthly' }))
      }
    }).catch(() => {})
  }, [])

  useEffect(() => {
    if (user) {
      setForm((f) => ({
        ...f,
        full_name: user.full_name || f.full_name,
        email: user.email || f.email,
        university_name: user.university_name || f.university_name,
        student_id: user.student_id || f.student_id,
      }))
    }
  }, [user])

  async function uploadLogo(file: File) {
    setUploading(true)
    try {
      setLogoUrl(URL.createObjectURL(file))
      ;(window as unknown as { __xhubLogoFile?: File }).__xhubLogoFile = file
    } finally {
      setUploading(false)
    }
  }

  async function uploadProof(file: File) {
    setUploadingProof(true)
    try {
      setProofUrl(URL.createObjectURL(file))
      ;(window as unknown as { __xhubPaymentFile?: File }).__xhubPaymentFile = file
    } finally {
      setUploadingProof(false)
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
      const proofFile = (window as unknown as { __xhubPaymentFile?: File }).__xhubPaymentFile

      if (form.subscription_plan !== 'free') {
        if (!form.subscription_transfer_number) throw new Error('يجب إدخال الرقم الذي تم التحويل منه')
        if (!proofFile) throw new Error('يجب إرفاق صورة التحويل (سكرين شوت)')
      }
      
      let brand: Brand;
      let qr_url = '';

      if (user) {
        brand = await api<Brand>('/api/subscriptions/apply', {
          method: 'POST',
          body: JSON.stringify({
            brand_name: form.brand_name,
            brand_category: form.brand_category,
            university_name: form.university_name,
            student_id: form.student_id,
            about: form.about,
            location: form.location,
            subscription_plan: form.subscription_plan,
            subscription_payment_method: form.subscription_plan !== 'free' ? form.subscription_payment_method : null,
            subscription_transfer_number: form.subscription_plan !== 'free' ? form.subscription_transfer_number : null,
            subscription_note: form.subscription_note,
          }),
        })
      } else {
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
        brand = res.brand
        qr_url = res.qr_url
      }

      if (file || proofFile) {
        let patchData: any = {}
        if (file) {
          const fd = new FormData()
          fd.append('file', file)
          try {
            const up = await api<{ url: string }>('/api/uploads', { method: 'POST', body: fd })
            patchData.logo_url = up.url
          } catch {}
        }
        if (proofFile) {
          const fd = new FormData()
          fd.append('file', proofFile)
          try {
            const up = await api<{ url: string }>('/api/uploads', { method: 'POST', body: fd })
            patchData.subscription_payment_proof_url = up.url
          } catch {}
        }
        if (Object.keys(patchData).length > 0) {
          brand = await api<Brand>('/api/brands/me', {
            method: 'PATCH',
            body: JSON.stringify(patchData),
          })
        }
      }
      await refresh()
      navigate('/brand-success', { state: { brand, qr_url } })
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
              <Field label="الاسم الكامل" value={form.full_name} onChange={(v) => setForm({ ...form, full_name: v })} required disabled={!!user} />
              <Field label="البريد الجامعي" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} required placeholder="name@students.cu.edu.eg" disabled={!!user} />
              {!user && (
                <>
                  <Field label="كلمة المرور" type="password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} required />
                  <Field label="تأكيد كلمة المرور" type="password" value={form.password_confirm} onChange={(v) => setForm({ ...form, password_confirm: v })} required />
                </>
              )}
              <Field label="اسم الجامعة" value={form.university_name} onChange={(v) => setForm({ ...form, university_name: v })} required disabled={!!user?.university_name} />
              <Field label="الرقم الجامعي" value={form.student_id} onChange={(v) => setForm({ ...form, student_id: v })} required disabled={!!user?.student_id} />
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
            <div className="space-y-4">
              <div className="rounded-xl bg-purple-500/10 p-4 text-sm">
                <p className="font-bold text-purple-200">اختر باقة الاشتراك</p>
                <p className="mt-2 text-xs text-muted">
                  {pricing?.is_free_trial_active !== false 
                    ? `يمكنك البدء مجاناً لمدة ${pricing?.free_trial_days || 60} يوم، أو الاشتراك مباشرة`
                    : 'اختر الباقة المناسبة لك للبدء'}
                </p>
              </div>

              <div className="space-y-2">
                {pricing?.is_free_trial_active !== false && (
                  <label className={`card flex cursor-pointer gap-3 p-4 ${form.subscription_plan === 'free' ? 'ring-2 ring-purple-500' : ''}`}>
                    <input type="radio" checked={form.subscription_plan === 'free'} onChange={() => setForm({ ...form, subscription_plan: 'free' })} />
                    <div>
                      <p className="font-bold">تجربة مجانية (Pro)</p>
                      <p className="text-sm text-pink-500">مجانًا لمدة {pricing?.free_trial_days || 60} يوم</p>
                    </div>
                  </label>
                )}

                {/* Pro Tier Options */}
                <div className="card space-y-2 p-3">
                  <p className="font-bold mb-2">باقة Pro</p>
                  <label className={`flex cursor-pointer gap-3 rounded bg-black/20 p-2 ${form.subscription_plan === 'pro_monthly' ? 'ring-1 ring-purple-500' : ''}`}>
                    <input type="radio" checked={form.subscription_plan === 'pro_monthly'} onChange={() => setForm({ ...form, subscription_plan: 'pro_monthly' })} />
                    <div className="flex-1">
                      <p className="font-bold text-sm">شهري</p>
                      <PlanPrice egp={pricing?.pro_monthly_egp} base={pricing?.pro_monthly_base_egp} badge={pricing?.pro_monthly_badge} />
                    </div>
                  </label>
                  <label className={`flex cursor-pointer gap-3 rounded bg-black/20 p-2 ${form.subscription_plan === 'pro_quarterly' ? 'ring-1 ring-purple-500' : ''}`}>
                    <input type="radio" checked={form.subscription_plan === 'pro_quarterly'} onChange={() => setForm({ ...form, subscription_plan: 'pro_quarterly' })} />
                    <div className="flex-1">
                      <p className="font-bold text-sm">ربع سنوي</p>
                      <PlanPrice egp={pricing?.pro_quarterly_egp} base={pricing?.pro_quarterly_base_egp} badge={pricing?.pro_quarterly_badge} />
                    </div>
                  </label>
                  <label className={`flex cursor-pointer gap-3 rounded bg-black/20 p-2 ${form.subscription_plan === 'pro_yearly' ? 'ring-1 ring-purple-500' : ''}`}>
                    <input type="radio" checked={form.subscription_plan === 'pro_yearly'} onChange={() => setForm({ ...form, subscription_plan: 'pro_yearly' })} />
                    <div className="flex-1">
                      <p className="font-bold text-sm">سنوي</p>
                      <PlanPrice egp={pricing?.pro_yearly_egp} base={pricing?.pro_yearly_base_egp} badge={pricing?.pro_yearly_badge} />
                    </div>
                  </label>
                </div>

                {/* Premium Tier Options */}
                <div className="card space-y-2 p-3">
                  <p className="font-bold mb-2">باقة Premium</p>
                  <label className={`flex cursor-pointer gap-3 rounded bg-black/20 p-2 ${form.subscription_plan === 'premium_monthly' ? 'ring-1 ring-purple-500' : ''}`}>
                    <input type="radio" checked={form.subscription_plan === 'premium_monthly'} onChange={() => setForm({ ...form, subscription_plan: 'premium_monthly' })} />
                    <div className="flex-1">
                      <p className="font-bold text-sm">شهري</p>
                      <PlanPrice egp={pricing?.premium_monthly_egp} base={pricing?.premium_monthly_base_egp} badge={pricing?.premium_monthly_badge} />
                    </div>
                  </label>
                  <label className={`flex cursor-pointer gap-3 rounded bg-black/20 p-2 ${form.subscription_plan === 'premium_quarterly' ? 'ring-1 ring-purple-500' : ''}`}>
                    <input type="radio" checked={form.subscription_plan === 'premium_quarterly'} onChange={() => setForm({ ...form, subscription_plan: 'premium_quarterly' })} />
                    <div className="flex-1">
                      <p className="font-bold text-sm">ربع سنوي</p>
                      <PlanPrice egp={pricing?.premium_quarterly_egp} base={pricing?.premium_quarterly_base_egp} badge={pricing?.premium_quarterly_badge} />
                    </div>
                  </label>
                  <label className={`flex cursor-pointer gap-3 rounded bg-black/20 p-2 ${form.subscription_plan === 'premium_yearly' ? 'ring-1 ring-purple-500' : ''}`}>
                    <input type="radio" checked={form.subscription_plan === 'premium_yearly'} onChange={() => setForm({ ...form, subscription_plan: 'premium_yearly' })} />
                    <div className="flex-1">
                      <p className="font-bold text-sm">سنوي</p>
                      <PlanPrice egp={pricing?.premium_yearly_egp} base={pricing?.premium_yearly_base_egp} badge={pricing?.premium_yearly_badge} />
                    </div>
                  </label>
                </div>
              </div>

              {form.subscription_plan !== 'free' && (
                <>
                  <p className="text-xs text-muted mt-4">حوّل المبلغ للإدمن ثم أدخل ملاحظة التحويل</p>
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
                  <Field label="الرقم المحول منه (مطلوب)" value={form.subscription_transfer_number} onChange={(v) => setForm({ ...form, subscription_transfer_number: v })} placeholder="مثال: 010xxxxxxxx" />
                  <Field label="ملاحظة التحويل (اختياري)" value={form.subscription_note} onChange={(v) => setForm({ ...form, subscription_note: v })} placeholder="اسم المحوّل / أي ملاحظات إضافية" />
                  
                  <div>
                    <label className="mb-1 block text-sm font-bold">صورة التحويل (مطلوب)</label>
                    <input type="file" accept="image/*" className="text-sm border border-white/10 rounded p-2 w-full" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadProof(f) }} />
                    {uploadingProof && <p className="text-xs text-muted">جاري الرفع...</p>}
                    {proofUrl && <img src={proofUrl} alt="" className="mt-2 h-24 object-cover rounded" />}
                  </div>
                </>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-2 text-sm">
              <Row label="الاسم" value={form.full_name} />
              <Row label="البريد" value={form.email} />
              <Row label="البراند" value={form.brand_name} />
              <Row label="الباقة" value={form.subscription_plan} />
              <Row label="طريقة الدفع" value={form.subscription_plan === 'free' ? 'مجانًا' : (form.subscription_payment_method === 'vodafone_cash' ? 'فودافون كاش' : 'InstaPay')} />
              {form.subscription_plan !== 'free' && <Row label="حوّلت إلى" value={payTo || '—'} />}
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
  label, value, onChange, type = 'text', required, placeholder, disabled
}: {
  label: string; value: string; onChange: (v: string) => void; type?: string; required?: boolean; placeholder?: string; disabled?: boolean
}) {
  return (
    <div>
      <label className="mb-1 block text-sm text-subtle">{label}</label>
      <input className="input" type={type} value={value} required={required} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} disabled={disabled} />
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
