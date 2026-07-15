import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api/client'

type Step = 'email' | 'reset' | 'done'

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function requestCode(e: FormEvent) {
    e.preventDefault()
    setError('')
    setInfo('')
    setLoading(true)
    try {
      const res = await api<{ message: string; reset_code?: string | null }>(
        '/api/auth/forgot-password',
        { method: 'POST', body: JSON.stringify({ email }) },
      )
      setInfo(res.message)
      if (res.reset_code) setCode(res.reset_code)
      setStep('reset')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل إرسال الكود')
    } finally {
      setLoading(false)
    }
  }

  async function resetPassword(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password !== passwordConfirm) {
      setError('كلمتا المرور غير متطابقتين')
      return
    }
    setLoading(true)
    try {
      await api('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email,
          code,
          new_password: password,
          new_password_confirm: passwordConfirm,
        }),
      })
      setStep('done')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل تعيين كلمة المرور')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page px-5 pt-12">
      <div className="mx-auto w-full max-w-md">
        <Link to="/login" className="mb-4 inline-block text-sm text-muted">
          ← رجوع لتسجيل الدخول
        </Link>
        <h1 className="mb-1 text-2xl font-extrabold">نسيت كلمة المرور</h1>
        <p className="mb-6 text-muted">عيّن كلمة مرور جديدة بحسابك الجامعي</p>

        {step === 'email' && (
          <form onSubmit={requestCode} className="card space-y-4 p-5">
            <div>
              <label className="mb-1.5 block text-sm text-subtle">البريد الجامعي</label>
              <input
                className="input"
                type="email"
                placeholder="name@students.cu.edu.eg"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            {error && <p className="text-sm text-pink-500">{error}</p>}
            <button className="btn-primary w-full" disabled={loading}>
              {loading ? 'جاري الإرسال...' : 'إرسال كود التحقق'}
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={resetPassword} className="card space-y-4 p-5">
            {info && <p className="text-sm text-muted">{info}</p>}
            {code && (
              <div className="rounded-xl bg-soft p-4 text-center">
                <p className="text-xs text-muted">كود التحقق</p>
                <p className="mt-1 font-mono text-2xl font-extrabold tracking-[0.3em] text-purple-500">
                  {code}
                </p>
                <p className="mt-2 text-xs text-faint">صالح لمدة 15 دقيقة</p>
              </div>
            )}
            <div>
              <label className="mb-1.5 block text-sm text-subtle">كود التحقق</label>
              <input
                className="input font-mono tracking-widest"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                inputMode="numeric"
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm text-subtle">كلمة المرور الجديدة</label>
              <input
                className="input"
                type="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm text-subtle">تأكيد كلمة المرور</label>
              <input
                className="input"
                type="password"
                minLength={8}
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                required
              />
            </div>
            {error && <p className="text-sm text-pink-500">{error}</p>}
            <button className="btn-primary w-full" disabled={loading}>
              {loading ? 'جاري الحفظ...' : 'حفظ كلمة المرور'}
            </button>
            <button
              type="button"
              className="btn-ghost w-full"
              disabled={loading}
              onClick={() => {
                setStep('email')
                setError('')
                setInfo('')
              }}
            >
              طلب كود جديد
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="card space-y-4 p-5 text-center">
            <p className="text-lg font-bold text-emerald-500">تم بنجاح</p>
            <p className="text-sm text-muted">يمكنك تسجيل الدخول بكلمة المرور الجديدة الآن.</p>
            <button className="btn-primary w-full" onClick={() => navigate('/login')}>
              تسجيل الدخول
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
