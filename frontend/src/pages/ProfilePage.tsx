import { Link } from 'react-router-dom'
import { Bell, LogIn, LogOut, Moon, ShoppingBag, Store, Shield, Sun } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'

const ROLE_AR: Record<string, string> = {
  student: 'طالب',
  brand_owner: 'صاحب براند',
  regular: 'مستخدم',
  admin: 'مسؤول المنصة',
}

export default function ProfilePage() {
  const { user, logout, loading } = useAuth()
  const { theme, toggleTheme } = useTheme()

  if (loading) {
    return <div className="page flex items-center justify-center text-muted">...</div>
  }

  if (!user) {
    return (
      <div className="page px-4 pt-10">
        <div className="mx-auto max-w-md text-center">
          <div className="mb-4 flex justify-end">
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-xl bg-soft p-2.5"
              aria-label="تبديل الوضع"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
          <div className="gradient-bg mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full text-white">
            <LogIn />
          </div>
          <h1 className="text-2xl font-extrabold">حسابي</h1>
          <p className="mt-2 text-muted">سجّل الدخول لإدارة ملفك والطلبات</p>
          <div className="mt-6 flex flex-col gap-3">
            <Link to="/login" className="btn-primary">تسجيل الدخول</Link>
            <Link to="/onboarding" className="btn-ghost">إنشاء حساب</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page px-4 pt-8">
      <div className="mx-auto max-w-md">
        <div className="card p-5 text-center">
          <div className="gradient-bg mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full text-xl font-extrabold text-white">
            {user.full_name.slice(0, 1)}
          </div>
          <h1 className="text-xl font-extrabold">{user.full_name}</h1>
          <p className="text-sm text-muted">{user.email}</p>
          <span className="mt-2 inline-block rounded-full bg-soft px-3 py-1 text-xs text-pink-500">
            {ROLE_AR[user.role] || user.role}
          </span>
          {user.university_name && (
            <p className="mt-2 text-sm text-faint">{user.university_name}</p>
          )}
        </div>

        <div className="mt-4 space-y-2">
          <button
            type="button"
            className="card flex w-full items-center gap-3 p-4"
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <Sun size={18} className="text-purple-400" /> : <Moon size={18} className="text-purple-400" />}
            <div className="flex-1 text-start">
              <span className="block font-semibold">المظهر</span>
              <span className="text-xs text-muted">{theme === 'dark' ? 'وضع داكن' : 'وضع فاتح'}</span>
            </div>
            <span className="text-sm font-semibold text-muted">
              {theme === 'dark' ? 'فاتح' : 'داكن'}
            </span>
          </button>
          <Link to="/notifications" className="card flex items-center gap-3 p-4">
            <Bell size={18} className="text-purple-400" />
            <span className="font-semibold">الإشعارات</span>
          </Link>
          <Link to="/orders" className="card flex items-center gap-3 p-4">
            <ShoppingBag size={18} className="text-purple-400" />
            <span className="font-semibold">طلباتي</span>
          </Link>
          <Link to="/cart" className="card flex items-center gap-3 p-4">
            <ShoppingBag size={18} className="text-purple-400" />
            <span className="font-semibold">السلة</span>
          </Link>
          {user.role === 'admin' && (
            <Link to="/admin" className="card flex items-center gap-3 p-4">
              <Shield size={18} className="text-purple-400" />
              <div className="text-start">
                <span className="block font-semibold">لوحة الإدمن</span>
                <span className="text-xs text-muted">تفعيل اشتراكات أصحاب البراند</span>
              </div>
            </Link>
          )}
          {(user.role === 'student' || user.role === 'regular') && (
            <Link to="/signup/brand" className="card flex items-center gap-3 p-4">
              <Store size={18} className="text-purple-400" />
              <div className="text-start">
                <span className="block font-semibold">اشترك كصاحب براند</span>
                <span className="text-xs text-muted">ادفع رسوم الاشتراك للإدمن وفعّل متجرك</span>
              </div>
            </Link>
          )}
          {user.role === 'brand_owner' && (
            <Link to="/dashboard" className="card flex items-center gap-3 p-4">
              <Store size={18} className="text-purple-400" />
              <div className="text-start">
                <span className="block font-semibold">داشبورد البراند</span>
                <span className="text-xs text-muted">الطلبات والمنتجات والاشتراك</span>
              </div>
            </Link>
          )}
          <button
            type="button"
            className="card flex w-full items-center gap-3 p-4 text-pink-500"
            onClick={logout}
          >
            <LogOut size={18} />
            <span className="font-semibold">تسجيل الخروج</span>
          </button>
        </div>
      </div>
    </div>
  )
}
