import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, setToken } from '../api/client'
import { useAuth } from '../context/AuthContext'

export default function StudentSignupPage() {
  const navigate = useNavigate()
  const { refresh } = useAuth()
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    university_name: '',
    student_id: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await api<{ access_token: string }>('/api/auth/register/student', {
        method: 'POST',
        body: JSON.stringify(form),
      })
      setToken(res.access_token)
      await refresh()
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل التسجيل')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page px-5 pt-10">
      <div className="mx-auto max-w-md">
        <Link to="/onboarding" className="text-sm text-muted">← رجوع</Link>
        <h1 className="mt-3 text-2xl font-extrabold">تسجيل طالب</h1>
        <p className="mt-1 text-sm text-muted">بريد جامعي موثّق مطلوب (.edu.eg)</p>
        <form onSubmit={onSubmit} className="card mt-5 space-y-3 p-5">
          {(
            [
              ['full_name', 'الاسم الكامل', 'text'],
              ['email', 'البريد الجامعي', 'email'],
              ['password', 'كلمة المرور', 'password'],
              ['university_name', 'الجامعة', 'text'],
              ['student_id', 'الرقم الجامعي', 'text'],
            ] as const
          ).map(([key, label, type]) => (
            <div key={key}>
              <label className="mb-1 block text-sm text-subtle">{label}</label>
              <input
                className="input"
                type={type}
                required
                placeholder={key === 'email' ? 'name@students.cu.edu.eg' : undefined}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
            </div>
          ))}
          {error && <p className="text-sm text-pink-400">{error}</p>}
          <button className="btn-primary w-full" disabled={loading}>
            إنشاء الحساب
          </button>
        </form>
      </div>
    </div>
  )
}
