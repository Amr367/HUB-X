import { Outlet, useLocation } from 'react-router-dom'
import BottomNav from './BottomNav'

const HIDE_NAV = [
  '/onboarding',
  '/login',
  '/forgot-password',
  '/signup',
  '/brand-success',
  '/checkout',
  '/order-success',
  '/workshop-success',
]

export default function AppShell() {
  const { pathname } = useLocation()
  const hide =
    HIDE_NAV.some((p) => pathname.startsWith(p)) ||
    /\/workshops\/[^/]+\/pay$/.test(pathname)

  return (
    <>
      <Outlet />
      {!hide && <BottomNav />}
    </>
  )
}
