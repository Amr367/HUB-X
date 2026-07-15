import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { api, mediaUrl } from '../api/client'
import type { PaymentMethod } from '../api/types'
import { Price } from './ui'

export type PaymentMethodOption = {
  id: PaymentMethod
  label: string
  desc: string
  destination?: string
}

export type PaymentMeta = {
  payment_proof_url?: string
  buyer_note?: string
  sender_phone?: string
}

export const PAYMENT_METHODS: PaymentMethodOption[] = [
  { id: 'vodafone_cash', label: 'فودافون كاش', desc: 'تحويل لمحفظة فودافون كاش' },
  { id: 'instapay', label: 'InstaPay', desc: 'تحويل عبر إنستا باي' },
  { id: 'fawry', label: 'فوري كاش', desc: 'ادفع من أقرب منفذ فوري' },
  { id: 'card', label: 'Visa / Mastercard', desc: 'بطاقة بنكية' },
  { id: 'cod', label: 'الدفع عند الاستلام / الحضور', desc: 'كاش عند التوصيل أو يوم الورشة' },
]

export function brandWalletMethods(vodafone?: string | null, instapay?: string | null): PaymentMethodOption[] {
  const list: PaymentMethodOption[] = []
  if (vodafone) {
    list.push({
      id: 'vodafone_cash',
      label: 'فودافون كاش',
      desc: `حوّل على رقم البراند: ${vodafone}`,
      destination: vodafone,
    })
  }
  if (instapay) {
    list.push({
      id: 'instapay',
      label: 'InstaPay',
      desc: `حوّل على حساب البراند: ${instapay}`,
      destination: instapay,
    })
  }
  return list
}

type Step = 'pay' | 'transfer' | 'fawry' | 'card'

export default function PaymentFlow({
  amount,
  summary,
  methods = PAYMENT_METHODS,
  loading = false,
  error = '',
  confirmLabel = 'تأكيد الدفع',
  requireProof = false,
  onConfirm,
}: {
  amount: number
  summary?: ReactNode
  methods?: PaymentMethodOption[]
  loading?: boolean
  error?: string
  confirmLabel?: string
  /** When true (product/checkout wallets), screenshot of transfer is required */
  requireProof?: boolean
  onConfirm: (method: PaymentMethod, meta?: PaymentMeta) => Promise<void> | void
}) {
  const initial = methods[0]?.id || 'vodafone_cash'
  const [method, setMethod] = useState<PaymentMethod>(initial)
  const [step, setStep] = useState<Step>('pay')
  const [senderPhone, setSenderPhone] = useState('')
  const [note, setNote] = useState('')
  const [proofUrl, setProofUrl] = useState('')
  const [uploading, setUploading] = useState(false)
  const [localError, setLocalError] = useState('')
  const [fawry, setFawry] = useState({ code: '', phone: '', pin: '' })
  const [card, setCard] = useState({ number: '', name: '', expiry: '', cvv: '' })

  const selected = useMemo(
    () => methods.find((m) => m.id === method) || methods[0],
    [methods, method],
  )

  const needsProof =
    requireProof && (method === 'vodafone_cash' || method === 'instapay')

  async function finish() {
    setLocalError('')
    if (needsProof && !proofUrl) {
      setLocalError('ارفع سكرين التحويل عشان صاحب البراند يأكد الطلب')
      return
    }
    await onConfirm(method, {
      payment_proof_url: proofUrl || undefined,
      buyer_note: note.trim() || undefined,
      sender_phone: senderPhone.trim() || undefined,
    })
  }

  async function onPickProof(file: File | null) {
    if (!file) return
    setLocalError('')
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await api<{ url: string }>('/api/uploads', { method: 'POST', body: fd })
      setProofUrl(res.url)
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'فشل رفع السكرين')
    } finally {
      setUploading(false)
    }
  }

  function continuePayment(e: FormEvent) {
    e.preventDefault()
    if (method === 'cod') {
      void finish()
      return
    }
    if (method === 'vodafone_cash' || method === 'instapay') {
      setStep('transfer')
      return
    }
    if (method === 'fawry') setStep('fawry')
    else if (method === 'card') setStep('card')
    else setStep('transfer')
  }

  if (!methods.length) {
    return (
      <div className="card p-5 text-center text-sm text-muted">
        البراند لم يضف رقم فودافون كاش أو إنستا باي بعد. تواصل مع صاحب البراند.
      </div>
    )
  }

  const showError = localError || error

  return (
    <div className="space-y-4">
      {summary}

      <div className="card flex items-center justify-between p-4">
        <span className="text-sm text-muted">المبلغ المستحق</span>
        <span className="text-lg">
          <Price value={amount} />
        </span>
      </div>

      {step === 'pay' && (
        <form onSubmit={continuePayment} className="space-y-3">
          <h2 className="font-bold">اختر طريقة الدفع</h2>
          {methods.map((m) => (
            <label
              key={m.id}
              className={`card flex cursor-pointer items-center gap-3 p-4 ${
                method === m.id ? 'ring-2 ring-purple-500' : ''
              }`}
            >
              <input
                type="radio"
                name="pay"
                checked={method === m.id}
                onChange={() => setMethod(m.id)}
              />
              <div>
                <p className="font-bold">{m.label}</p>
                <p className="text-xs text-muted">{m.desc}</p>
                {m.destination && (
                  <p className="mt-1 font-mono text-sm font-bold text-pink-500">{m.destination}</p>
                )}
              </div>
            </label>
          ))}
          {showError && <p className="text-sm text-pink-400">{showError}</p>}
          <button className="btn-primary w-full" disabled={loading}>
            {method === 'cod'
              ? loading
                ? 'جاري التأكيد...'
                : confirmLabel
              : 'متابعة الدفع'}
          </button>
        </form>
      )}

      {step === 'transfer' && (
        <form
          className="card space-y-3 p-5"
          onSubmit={(e) => {
            e.preventDefault()
            void finish()
          }}
        >
          <button type="button" className="text-sm text-muted" onClick={() => setStep('pay')}>
            ← تغيير طريقة الدفع
          </button>
          <h2 className="font-bold">
            {method === 'vodafone_cash' ? 'تحويل فودافون كاش' : 'تحويل InstaPay'}
          </h2>
          <div className="rounded-xl bg-soft p-4 text-sm">
            <p className="text-muted">حوّل إلى رقم صاحب البراند</p>
            <p className="mt-1 font-mono text-lg font-bold text-pink-500">
              {selected?.destination || '—'}
            </p>
            <p className="mt-2">
              المبلغ: <Price value={amount} />
            </p>
          </div>
          <ol className="list-decimal list-inside space-y-1 text-sm text-muted">
            <li>افتح تطبيق {method === 'vodafone_cash' ? 'فودافون كاش' : 'InstaPay'}</li>
            <li>حوّل المبلغ للرقم الظاهر أعلاه</li>
            <li>التقط سكرين التحويل وارفعه هنا</li>
            <li>صاحب البراند يشوف السكرين ويأكد طلبك</li>
          </ol>
          <input
            className="input"
            placeholder="رقم محفظتك (اختياري)"
            value={senderPhone}
            onChange={(e) => setSenderPhone(e.target.value)}
          />
          <div>
            <label className="mb-1.5 block text-sm text-subtle">
              سكرين التحويل {needsProof ? '(مطلوب)' : ''}
            </label>
            <input
              className="input"
              type="file"
              accept="image/*"
              onChange={(e) => void onPickProof(e.target.files?.[0] || null)}
              required={needsProof}
            />
            {uploading && <p className="mt-1 text-xs text-muted">جاري رفع الصورة...</p>}
            {proofUrl && (
              <img
                src={mediaUrl(proofUrl)}
                alt="إثبات التحويل"
                className="mt-2 max-h-48 rounded-xl border border-line object-contain"
              />
            )}
          </div>
          <input
            className="input"
            placeholder="ملاحظة للمشتري (اختياري)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          {showError && <p className="text-sm text-pink-400">{showError}</p>}
          <button className="btn-primary w-full" disabled={loading || uploading}>
            {loading ? 'جاري إرسال الطلب...' : confirmLabel}
          </button>
        </form>
      )}

      {step === 'fawry' && (
        <form
          className="card space-y-3 p-5"
          onSubmit={(e) => {
            e.preventDefault()
            void finish()
          }}
        >
          <button type="button" className="text-sm text-muted" onClick={() => setStep('pay')}>
            ← تغيير طريقة الدفع
          </button>
          <h2 className="font-bold">خطوات فوري</h2>
          <input className="input" placeholder="كود فوري" value={fawry.code} onChange={(e) => setFawry({ ...fawry, code: e.target.value })} required />
          <input className="input" placeholder="رقم الهاتف" value={fawry.phone} onChange={(e) => setFawry({ ...fawry, phone: e.target.value })} required />
          <input className="input" placeholder="PIN" type="password" value={fawry.pin} onChange={(e) => setFawry({ ...fawry, pin: e.target.value })} required />
          {showError && <p className="text-sm text-pink-400">{showError}</p>}
          <button className="btn-primary w-full" disabled={loading}>{confirmLabel}</button>
        </form>
      )}

      {step === 'card' && (
        <form
          className="card space-y-3 p-5"
          onSubmit={(e) => {
            e.preventDefault()
            void finish()
          }}
        >
          <button type="button" className="text-sm text-muted" onClick={() => setStep('pay')}>
            ← تغيير طريقة الدفع
          </button>
          <h2 className="font-bold">بيانات البطاقة</h2>
          <input className="input" placeholder="رقم البطاقة" value={card.number} onChange={(e) => setCard({ ...card, number: e.target.value })} required />
          <input className="input" placeholder="الاسم على البطاقة" value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} required />
          <div className="flex gap-2">
            <input className="input" placeholder="MM/YY" value={card.expiry} onChange={(e) => setCard({ ...card, expiry: e.target.value })} required />
            <input className="input" placeholder="CVV" value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value })} required />
          </div>
          {showError && <p className="text-sm text-pink-400">{showError}</p>}
          <button className="btn-primary w-full" disabled={loading}>{confirmLabel}</button>
        </form>
      )}
    </div>
  )
}
