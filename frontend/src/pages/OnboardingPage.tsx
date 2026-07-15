import { Link } from 'react-router-dom'
import { GraduationCap, ShoppingBag, Store } from 'lucide-react'

const roles = [
  {
    to: '/signup/student',
    title: 'طالب',
    desc: 'اكتشف البراندات والكورسات والبازارات — بريد جامعي مطلوب',
    icon: GraduationCap,
  },
  {
    to: '/signup/brand',
    title: 'صاحب براند',
    desc: 'اشترك وادفع للإدمن — بعد التفعيل تقدر تبيع',
    icon: Store,
  },
  {
    to: '/signup/regular',
    title: 'مستخدم',
    desc: 'تصفّح وتسوّق — بريد جامعي مطلوب',
    icon: ShoppingBag,
  },
]

export default function OnboardingPage() {
  return (
    <div className="page flex flex-col px-5 pt-10">
      <div className="mb-10 text-center">
        <p className="mb-2 text-sm font-semibold tracking-wide text-purple-500">X-HUB</p>
        <h1 className="mb-2 text-3xl font-extrabold gradient-text">Where Student Brands Grow</h1>
        <p className="text-muted">اختر نوع حسابك — الدخول ببريد جامعي فقط (.edu.eg)</p>
      </div>

      <div className="mx-auto flex w-full max-w-md flex-col gap-3">
        {roles.map(({ to, title, desc, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="card flex items-center gap-4 p-4 transition hover:bg-card-hover"
          >
            <span className="gradient-bg rounded-2xl p-3 text-white">
              <Icon size={22} />
            </span>
            <div className="flex-1">
              <h3 className="font-bold text-lg">{title}</h3>
              <p className="text-sm text-muted">{desc}</p>
            </div>
          </Link>
        ))}
      </div>

      <p className="mt-8 text-center text-sm text-faint">
        لديك حساب؟{' '}
        <Link to="/login" className="font-semibold text-pink-400">
          تسجيل الدخول
        </Link>
      </p>
      <Link to="/" className="mt-4 text-center text-sm text-faint underline">
        تصفّح كزائر
      </Link>
    </div>
  )
}
