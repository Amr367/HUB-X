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
    <nav className="fixed bottom-0 inset-x-0 z-50 border-t border-line chrome backdrop-blur-md">
      <div className="mx-auto flex max-w-lg items-stretch justify-between px-2 pb-[env(safe-area-inset-bottom)]">
        {tabs.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition ${
                isActive ? 'text-text' : 'text-faint'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`rounded-xl p-1.5 ${
                    isActive ? 'gradient-bg text-white shadow-lg shadow-purple-500/20' : ''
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
    </nav>
  )
}
