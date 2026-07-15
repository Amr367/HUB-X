import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, setToken } from '../api/client'
import { useAuth } from '../context/AuthContext'

export default function RegularSignupPage() {
  const navigate = useNavigate()
  const { refresh } = useAuth()
  const [form, setForm] = useState({ full_name: '', email: '', password: '', phone: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await api<{ access_token: string }>('/api/auth/register/regular', {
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
        <h1 className="mt-3 text-2xl font-extrabold">تسجيل مستخدم</h1>
        <p className="mt-1 text-sm text-muted">بريد جامعي موثّق مطلوب (.edu.eg)</p>
        <form onSubmit={onSubmit} className="card mt-5 space-y-3 p-5">
          <div>
            <label className="mb-1 block text-sm">الاسم</label>
            <input className="input" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-sm">البريد الجامعي</label>
            <input
              className="input"
              type="email"
              required
              placeholder="name@students.cu.edu.eg"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm">رقم الهاتف</label>
            <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-sm">كلمة المرور</label>
            <input className="input" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          {error && <p className="text-sm text-pink-400">{error}</p>}
          <button className="btn-primary w-full" disabled={loading}>إنشاء الحساب</button>
        </form>
      </div>
    </div>
  )
}
