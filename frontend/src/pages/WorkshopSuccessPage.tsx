import { Link, useLocation } from 'react-router-dom'
import type { PaymentMethod, Workshop } from '../api/types'
import { Price } from '../components/ui'

const PAY_LABEL: Record<PaymentMethod, string> = {
  vodafone_cash: 'فودافون كاش',
  fawry: 'فوري',
  card: 'بطاقة',
  instapay: 'InstaPay',
  cod: 'عند الحضور',
}

export default function WorkshopSuccessPage() {
  const location = useLocation()
  const state = location.state as {
    workshop?: Workshop
    payment_method?: PaymentMethod
  } | null

  return (
    <div className="page flex flex-col items-center px-5 pt-16 text-center">
      <div className="gradient-bg mb-4 flex h-16 w-16 items-center justify-center rounded-full text-2xl font-bold">
        ✓
      </div>
      <h1 className="text-2xl font-extrabold">تم حجز الكورس بنجاح</h1>
      {state?.workshop && (
        <div className="card mt-6 w-full max-w-md space-y-2 p-5 text-start text-sm">
          <p className="font-bold">{state.workshop.title}</p>
          <div className="flex justify-between text-muted">
            <span>طريقة الدفع</span>
            <span>{state.payment_method ? PAY_LABEL[state.payment_method] : '—'}</span>
          </div>
          <div className="flex justify-between font-bold">
            <span>المبلغ</span>
            <Price value={state.workshop.price_egp} />
          </div>
        </div>
      )}
      <Link to="/workshops" className="btn-primary mt-8 w-full max-w-md text-center">
        رجوع للكورسات
      </Link>
    </div>
  )
}
