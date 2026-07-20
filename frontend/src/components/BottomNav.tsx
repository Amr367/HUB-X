import { NavLink } from 'react-router-dom'
import { Home, Store, GraduationCap, Heart, User } from 'lucide-react'

const tabs = [
  { to: '/', label: 'الرئيسية', icon: Home, end: true },
  { to: '/bazaars', label: 'البازارات', icon: Store },
  { to: '/workshops', label: 'الكورسات', icon: GraduationCap },
  { to: '/wishlist', label: 'المفضلة', icon: Heart },
  { to: '/profile', label: 'حسابي', icon: User },
]

export default function BottomNav() {
  return (
    <nav className="fixed bottom-0 sm:bottom-4 inset-x-0 z-50 pointer-events-none flex justify-center px-0 sm:px-4">
      <div className="pointer-events-auto w-full sm:max-w-md border-t sm:border border-line chrome backdrop-blur-xl sm:rounded-2xl sm:shadow-2xl shadow-purple-500/10">
        <div className="flex items-stretch justify-between px-2 py-1 pb-[env(safe-area-inset-bottom)]">
          {tabs.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-semibold transition ${
                  isActive ? 'text-text' : 'text-faint hover:text-subtle'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`rounded-xl p-1.5 transition-all ${
                      isActive ? 'gradient-bg text-white shadow-lg shadow-purple-500/25 scale-105' : ''
                    }`}
                  >
                    <Icon size={18} strokeWidth={isActive ? 2.5 : 2} />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </div>
    </nav>
  )
}

