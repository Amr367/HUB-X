import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ShopProvider } from './context/ShopContext'
import { ThemeProvider } from './context/ThemeContext'
import AppShell from './components/AppShell'
import OnboardingPage from './pages/OnboardingPage'
import LoginPage from './pages/LoginPage'
import StudentSignupPage from './pages/StudentSignupPage'
import RegularSignupPage from './pages/RegularSignupPage'
import BrandSignupWizard from './pages/BrandSignupWizard'
import BrandSuccessPage from './pages/BrandSuccessPage'
import HomePage from './pages/HomePage'
import BrandPage from './pages/BrandPage'
import ProductDetailPage from './pages/ProductDetailPage'
import CartPage from './pages/CartPage'
import CheckoutPage from './pages/CheckoutPage'
import OrderSuccessPage from './pages/OrderSuccessPage'
import WorkshopsPage from './pages/WorkshopsPage'
import BazaarsPage from './pages/BazaarsPage'
import WishlistPage from './pages/WishlistPage'
import NotificationsPage from './pages/NotificationsPage'
import ProfilePage from './pages/ProfilePage'
import WorkshopCheckoutPage from './pages/WorkshopCheckoutPage'
import WorkshopSuccessPage from './pages/WorkshopSuccessPage'
import BrandDashboardPage from './pages/BrandDashboardPage'
import AdminPage from './pages/AdminPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import MyOrdersPage from './pages/MyOrdersPage'

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ShopProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/onboarding" element={<OnboardingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/signup/student" element={<StudentSignupPage />} />
                <Route path="/signup/regular" element={<RegularSignupPage />} />
                <Route path="/signup/brand" element={<BrandSignupWizard />} />
                <Route path="/brand-success" element={<BrandSuccessPage />} />
                <Route path="/dashboard" element={<BrandDashboardPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/brand/:slug" element={<BrandPage />} />
                <Route path="/product/:id" element={<ProductDetailPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/order-success/:id" element={<OrderSuccessPage />} />
                <Route path="/orders" element={<MyOrdersPage />} />
                <Route path="/workshops" element={<WorkshopsPage />} />
                <Route path="/workshops/:id/pay" element={<WorkshopCheckoutPage />} />
                <Route path="/workshop-success" element={<WorkshopSuccessPage />} />
                <Route path="/bazaars" element={<BazaarsPage />} />
                <Route path="/wishlist" element={<WishlistPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </ShopProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}
