import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, setToken } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { signInWithGoogle, requestFCMToken } from '../firebase/config'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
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

  async function handleGoogleLogin() {
    setError('')
    setGoogleLoading(true)
    try {
      const { idToken } = await signInWithGoogle()
      const fcmToken = await requestFCMToken()
      const res = await api<{ access_token: string }>('/api/auth/firebase-login', {
        method: 'POST',
        body: JSON.stringify({ id_token: idToken, fcm_token: fcmToken }),
      })
      setToken(res.access_token)
      await refresh()
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل تسجيل الدخول بـ Google')
    } finally {
      setGoogleLoading(false)
    }
  }

  return (
    <div className="page px-5 pt-12">
      <div className="mx-auto w-full max-w-md">
        <h1 className="mb-1 text-2xl font-extrabold">تسجيل الدخول</h1>
        <p className="mb-6 text-muted">الدخول ببريد جامعي فقط (.edu.eg)</p>

        <div className="card space-y-4 p-5 mb-4">
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={googleLoading}
            className="w-full flex items-center justify-center gap-3 bg-white text-gray-900 font-bold py-2.5 px-4 rounded-xl shadow hover:bg-gray-100 transition-all text-sm"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            {googleLoading ? 'جاري الاتصال بـ Google...' : 'متابعة بواسطة Google'}
          </button>

          <div className="relative flex items-center justify-center my-2">
            <span className="absolute bg-[#12121a] px-3 text-xs text-faint">أو بواسطة البريد</span>
            <div className="w-full border-t border-white/10" />
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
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
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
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
        </div>

        <p className="mt-4 text-center text-sm text-faint">
          <Link to="/onboarding" className="text-purple-500">
            إنشاء حساب جديد
          </Link>
        </p>
      </div>
    </div>
  )
}

