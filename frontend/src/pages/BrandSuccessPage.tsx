import { useLocation, Link } from 'react-router-dom'
import type { Brand } from '../api/types'
import { Price } from '../components/ui'

export default function BrandSuccessPage() {
  const location = useLocation()
  const state = location.state as { brand?: Brand; qr_url?: string } | null

  if (!state?.brand) {
    return (
      <div className="page flex flex-col items-center justify-center px-5">
        <p className="text-muted">لا توجد بيانات براند</p>
        <Link to="/" className="btn-primary mt-4">الذهاب للرئيسية</Link>
      </div>
    )
  }

  const { brand, qr_url } = state
  const pending = brand.status === 'pending_subscription' || !brand.status

  return (
    <div className="page px-5 pt-12">
      <div className="mx-auto max-w-md text-center">
        <div className="gradient-bg mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full text-2xl font-bold">
          {pending ? '…' : '✓'}
        </div>
        <h1 className="text-2xl font-extrabold">
          {pending ? 'تم إرسال طلب الاشتراك' : 'تم تفعيل براندك'}
        </h1>
        <p className="mt-2 text-muted">{brand.name}</p>

        {pending && (
          <div className="card mt-5 space-y-2 p-4 text-sm text-start">
            <p className="text-amber-300 font-semibold">بانتظار تأكيد الإدمن</p>
            <p className="text-muted">
              بعد ما الإدمن يتأكد من تحويلك لرسوم الاشتراك، هيشغّل حسابك كصاحب براند وتقدر تنزل منتجاتك.
            </p>
            {brand.subscription_fee_egp != null && (
              <p>الرسوم: <Price value={brand.subscription_fee_egp} /></p>
            )}
            {brand.subscription_paid_to && (
              <p className="font-mono text-pink-500">حوّلت إلى: {brand.subscription_paid_to}</p>
            )}
          </div>
        )}

        <div className="card mt-5 space-y-3 p-5">
          <p className="text-sm text-muted">Brand ID</p>
          <p className="font-mono text-sm font-bold tracking-wide text-pink-500 break-all">
            {brand.brand_code}
          </p>
          {qr_url && (
            <img src={qr_url} alt="QR" className="mx-auto w-40 rounded-xl bg-white p-2 opacity-60" />
          )}
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <Link to="/dashboard" className="btn-primary text-center">
            متابعة حالة الاشتراك
          </Link>
          <Link to="/" className="text-sm text-muted underline">الرئيسية</Link>
        </div>
      </div>
    </div>
  )
}
