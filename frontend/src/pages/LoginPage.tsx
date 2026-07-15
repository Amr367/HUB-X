import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, setToken } from '../api/client'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { refresh } = useAuth()
  const navigate = useNavigate()

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await api<{ access_token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      setToken(res.access_token)
      await refresh()
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل الدخول')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page px-5 pt-12">
      <div className="mx-auto w-full max-w-md">
        <h1 className="mb-1 text-2xl font-extrabold">تسجيل الدخول</h1>
        <p className="mb-6 text-muted">الدخول ببريد جامعي فقط (.edu.eg)</p>
        <form onSubmit={onSubmit} className="card space-y-4 p-5">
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
          <div>
            <label className="mb-1.5 block text-sm text-subtle">كلمة المرور</label>
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <div className="mt-2 text-end">
              <Link to="/forgot-password" className="text-sm text-purple-500">
                نسيت كلمة المرور؟
              </Link>
            </div>
          </div>
          {error && <p className="text-sm text-pink-400">{error}</p>}
          <button className="btn-primary w-full" disabled={loading}>
            {loading ? 'جاري الدخول...' : 'دخول'}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-faint">
          <Link to="/onboarding" className="text-purple-500">إنشاء حساب</Link>
        </p>
      </div>
    </div>
  )
}
