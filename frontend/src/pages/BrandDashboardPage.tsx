import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ExternalLink, Plus, QrCode, Trash2, Upload } from 'lucide-react'
import { api, mediaUrl } from '../api/client'
import type { Brand, Order, Product, PromoCode } from '../api/types'
import { Price, Stars } from '../components/ui'
import { useAuth } from '../context/AuthContext'

type Tab = 'orders' | 'products' | 'add' | 'settings' | 'promo_codes' | 'analytics'

const STATUS_AR: Record<string, string> = {
  pending: 'بانتظار تأكيد الدفع',
  confirmed: 'مؤكد',
  cancelled: 'ملغي',
  shipped: 'تم الشحن',
}

const PAY_AR: Record<string, string> = {
  vodafone_cash: 'فودافون كاش',
  instapay: 'InstaPay',
}

const CATEGORIES = [
  { id: 'cosmetics', label: 'مستحضرات' },
  { id: 'clothing', label: 'ملابس' },
  { id: 'accessories', label: 'إكسسوارات' },
  { id: 'shoes', label: 'أحذية' },
  { id: 'bags', label: 'شنط' },
  { id: 'food', label: 'أكل ومشروبات' },
  { id: 'other', label: 'أخرى' },
]

export default function BrandDashboardPage() {
  const { user, loading: authLoading } = useAuth()
  const [tab, setTab] = useState<Tab>('orders')
  const [brand, setBrand] = useState<Brand | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [orderBusy, setOrderBusy] = useState<number | null>(null)
  const [analyticsData, setAnalyticsData] = useState<{ visits: number, followers: number } | null>(null)

  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([])
  const [promoForm, setPromoForm] = useState({
    code: '',
    discount_percent: '',
    max_uses: '',
    is_active: true,
  })

  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    price_egp: '',
    category: '',
    image_url: '',
  })
  const [savingProduct, setSavingProduct] = useState(false)
  const [uploading, setUploading] = useState(false)

  const [settings, setSettings] = useState({
    about: '',
    location: '',
    contact_phone: '',
    contact_email: '',
    logo_url: '',
    cover_url: '',
    vodafone_cash: '',
    instapay_number: '',
    offers_shipping: false,
    shipping_fee_egp: '0',
  })
  const [savingSettings, setSavingSettings] = useState(false)
  const [settingsMsg, setSettingsMsg] = useState('')

  const load = useCallback(async () => {
    setError('')
    setLoading(true)
    try {
      const b = await api<Brand>('/api/brands/me')
      setBrand(b)
      setSettings({
        about: b.about || '',
        location: b.location || '',
        contact_phone: b.contact_phone || '',
        contact_email: b.contact_email || '',
        logo_url: b.logo_url || '',
        cover_url: b.cover_url || '',
        vodafone_cash: b.vodafone_cash || '',
        instapay_number: b.instapay_number || '',
        offers_shipping: !!b.offers_shipping,
        shipping_fee_egp: String(b.shipping_fee_egp ?? 0),
      })
      if (b.status === 'active') {
        const list = await api<Product[]>('/api/brands/me/products')
        setProducts(list)
        const myOrders = await api<Order[]>('/api/orders/brand/mine')
        setOrders(myOrders)
        if (b.subscription_plan?.startsWith('premium_')) {
          try {
            const myPromos = await api<PromoCode[]>('/api/brands/me/promo-codes')
            setPromoCodes(myPromos)
            const data = await api<{ visits: number, followers: number }>('/api/brands/me/analytics')
            setAnalyticsData(data)
          } catch (e) {}
        }
      } else {
        setProducts([])
        setOrders([])
        setPromoCodes([])
      }
      setProductForm((f) => ({ ...f, category: f.category || b.category }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل الداشبورد')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user?.role === 'brand_owner') load()
  }, [user, load])

  async function uploadImage(file: File): Promise<string> {
    const fd = new FormData()
    fd.append('file', file)
    const up = await api<{ url: string }>('/api/uploads', { method: 'POST', body: fd })
    return up.url
  }

  async function onAddProduct(e: FormEvent) {
    e.preventDefault()
    setSavingProduct(true)
    setError('')
    try {
      await api<Product>('/api/brands/me/products', {
        method: 'POST',
        body: JSON.stringify({
          name: productForm.name,
          description: productForm.description || null,
          price_egp: Number(productForm.price_egp),
          category: productForm.category || brand?.category,
          image_url: productForm.image_url || null,
        }),
      })
      setProductForm({
        name: '',
        description: '',
        price_egp: '',
        category: brand?.category || '',
        image_url: '',
      })
      setTab('products')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل إضافة المنتج')
    } finally {
      setSavingProduct(false)
    }
  }

  async function onDeleteProduct(id: number) {
    if (!confirm('حذف هذا المنتج؟')) return
    await api(`/api/brands/me/products/${id}`, { method: 'DELETE' })
    await load()
  }

  async function onSaveSettings(e: FormEvent) {
    e.preventDefault()
    setSavingSettings(true)
    setSettingsMsg('')
    setError('')
    try {
      const updated = await api<Brand>('/api/brands/me', {
        method: 'PATCH',
        body: JSON.stringify({
          about: settings.about || null,
          location: settings.location || null,
          contact_phone: settings.contact_phone || null,
          contact_email: settings.contact_email || null,
          logo_url: settings.logo_url || null,
          cover_url: settings.cover_url || null,
          vodafone_cash: settings.vodafone_cash || null,
          instapay_number: settings.instapay_number || null,
          offers_shipping: settings.offers_shipping,
          shipping_fee_egp: settings.offers_shipping
            ? Number(settings.shipping_fee_egp) || 0
            : 0,
        }),
      })
      setBrand(updated)
      setSettingsMsg('تم حفظ إعدادات البراند')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل الحفظ')
    } finally {
      setSavingSettings(false)
    }
  }

  async function onSavePromo(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await api('/api/brands/me/promo-codes', {
        method: 'POST',
        body: JSON.stringify({
          code: promoForm.code,
          discount_percent: Number(promoForm.discount_percent),
          max_uses: promoForm.max_uses ? Number(promoForm.max_uses) : null,
          is_active: promoForm.is_active,
        }),
      })
      setPromoForm({ code: '', discount_percent: '', max_uses: '', is_active: true })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل إضافة الكود')
    }
  }

  async function onTogglePromo(p: PromoCode) {
    try {
      await api(`/api/brands/me/promo-codes/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !p.is_active }),
      })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل التعديل')
    }
  }

  async function onDeletePromo(id: number) {
    if (!confirm('حذف هذا الكود؟')) return
    try {
      await api(`/api/brands/me/promo-codes/${id}`, { method: 'DELETE' })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'لا يمكن حذف كود تم استخدامه')
    }
  }

  if (authLoading) {
    return <div className="page flex items-center justify-center text-muted">...</div>
  }

  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'brand_owner') return <Navigate to="/profile" replace />

  if (loading) {
    return <div className="page flex items-center justify-center text-muted">جاري تحميل الداشبورد...</div>
  }

  if (!brand) {
    return (
      <div className="page flex flex-col items-center justify-center gap-3 px-5">
        <p className="text-pink-400">{error || 'لا يوجد براند'}</p>
        <Link to="/signup/brand" className="btn-primary">إنشاء براند</Link>
      </div>
    )
  }

  return (
    <div className="page px-4 pt-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-purple-500">داشبورد صاحب البراند</p>
            <h1 className="text-2xl font-extrabold">{brand.name}</h1>
            <p className="mt-1 font-mono text-xs text-pink-500">{brand.brand_code}</p>
          </div>
          <img
            src={mediaUrl(brand.logo_url)}
            alt=""
            className="h-14 w-14 rounded-2xl object-cover ring-2 ring-purple-500/30"
          />
        </div>

        <div className="card mb-5 flex flex-wrap items-center gap-3 p-4">
          <Stars rating={brand.rating} />
          <span className="text-sm text-muted">{products.length} منتج</span>
          <Link to={`/brand/${brand.slug}`} className="ms-auto inline-flex items-center gap-1 text-sm text-purple-500">
            عرض الصفحة العامة <ExternalLink size={14} />
          </Link>
        </div>

        {brand.status === 'pending_subscription' && (
          <div className="card mb-5 border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
            <p className="font-bold text-amber-300">اشتراكك قيد تأكيد الإدمن</p>
            <p className="mt-1 text-subtle">
              بعد ما الإدمن يأكد استلام رسوم الاشتراك، هيتفتح لك رفع المنتجات واستقبال الطلبات.
            </p>
            {brand.subscription_paid_to && (
              <p className="mt-2 font-mono text-pink-500">حوّلت إلى: {brand.subscription_paid_to}</p>
            )}
          </div>
        )}

        {brand.status === 'suspended' && (
          <div className="card mb-5 border border-pink-500/30 bg-pink-500/10 p-4 text-sm">
            <p className="font-bold text-pink-400">انتهى الاشتراك واتقفل تلقائياً</p>
            <p className="mt-1 text-subtle">
              تواصل مع الإدمن لتجديد الاشتراك (شهر / فترة مجانية).
            </p>
            {brand.subscription_expires_at && (
              <p className="mt-2 text-xs text-muted">
                انتهى في:{' '}
                {new Date(brand.subscription_expires_at).toLocaleDateString('ar-EG')}
              </p>
            )}
          </div>
        )}

        {brand.status === 'active' && brand.subscription_expires_at && (
          <div className="card mb-5 border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm">
            <p className="font-bold text-emerald-400">
              {brand.subscription_kind === 'free' ? 'فترة مجانية نشطة' : 'اشتراك نشط'}
            </p>
            <p className="mt-1 text-subtle">
              ينتهي في {new Date(brand.subscription_expires_at).toLocaleDateString('ar-EG')}
              {' — '}
              متبقي{' '}
              {Math.max(
                0,
                Math.ceil(
                  (new Date(brand.subscription_expires_at).getTime() - Date.now()) / 86400000,
                ),
              )}{' '}
              يوم، وبعدها الحساب يقفل لوحده.
            </p>
          </div>
        )}

        <div className="mb-5 flex flex-wrap gap-2">
          {(
            [
              ['orders', 'الطلبات'] as const,
              ['products', 'منتجاتي'] as const,
              ['add', 'إضافة منتج'] as const,
              ...(brand.subscription_plan?.startsWith('premium_') ? [['promo_codes', 'أكواد الخصم'] as const, ['analytics', 'التحليلات'] as const] : []),
              ['settings', 'إعدادات'] as const,
            ]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-w-[22%] flex-1 rounded-xl py-2.5 text-sm font-bold ${
                tab === id ? 'gradient-bg' : 'bg-soft text-subtle'
              }`}
            >
              {label}
              {id === 'orders' && orders.some((o) => o.status === 'pending') ? (
                <span className="ms-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-pink-500 px-1 text-[10px]">
                  {orders.filter((o) => o.status === 'pending').length}
                </span>
              ) : null}
            </button>
          ))}
        </div>

        {error && <p className="mb-3 text-sm text-pink-400">{error}</p>}

        {tab === 'orders' && (
          <div className="space-y-3">
            {!orders.length && (
              <div className="card p-8 text-center text-muted">لا توجد طلبات بعد</div>
            )}
            {orders.map((o) => (
              <article key={o.id} className="card space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">طلب #{o.id}</p>
                    <p className="text-xs text-muted">
                      {o.buyer_name} · {o.buyer_email}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
                      o.status === 'pending'
                        ? 'bg-amber-500/20 text-amber-300'
                        : o.status === 'confirmed'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-soft-strong text-muted'
                    }`}
                  >
                    {STATUS_AR[o.status] || o.status}
                  </span>
                </div>
                <ul className="space-y-1 text-sm text-subtle">
                  {o.items.map((it) => (
                    <li key={`${o.id}-${it.product_id}`}>
                      {it.product_name} × {it.quantity}
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>
                    {PAY_AR[o.payment_method] || o.payment_method}
                    {o.payment_destination ? (
                      <span className="ms-2 font-mono text-pink-500">{o.payment_destination}</span>
                    ) : null}
                  </span>
                  <Price value={o.total_egp} />
                </div>
                {o.buyer_note && (
                  <p className="text-xs text-muted">ملاحظة: {o.buyer_note}</p>
                )}
                {o.payment_proof_url && (
                  <div>
                    <p className="mb-1 text-xs text-muted">سكرين التحويل:</p>
                    <a href={mediaUrl(o.payment_proof_url)} target="_blank" rel="noreferrer">
                      <img
                        src={mediaUrl(o.payment_proof_url)}
                        alt="إثبات دفع"
                        className="max-h-48 rounded-xl border border-line object-contain"
                      />
                    </a>
                  </div>
                )}
                {o.buyer_rating != null && (
                  <p className="text-xs text-amber-400">تقييم المشتري: {o.buyer_rating}/5
                    {o.buyer_review ? ` — ${o.buyer_review}` : ''}
                  </p>
                )}
                {o.status === 'pending' && (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      className="btn-primary flex-1 text-sm"
                      disabled={orderBusy === o.id}
                      onClick={async () => {
                        setOrderBusy(o.id)
                        try {
                          await api(`/api/orders/${o.id}/confirm-payment`, { method: 'POST' })
                          await load()
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'فشل التأكيد')
                        } finally {
                          setOrderBusy(null)
                        }
                      }}
                    >
                      تأكيد استلام التحويل
                    </button>
                    <button
                      type="button"
                      className="btn-ghost text-sm text-pink-500"
                      disabled={orderBusy === o.id}
                      onClick={async () => {
                        if (!confirm('إلغاء الطلب؟')) return
                        setOrderBusy(o.id)
                        try {
                          await api(`/api/orders/${o.id}/cancel`, { method: 'POST' })
                          await load()
                        } finally {
                          setOrderBusy(null)
                        }
                      }}
                    >
                      إلغاء
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}

        {tab === 'products' && (
          <div className="space-y-3">
            {!products.length && (
              <div className="card p-8 text-center text-muted">
                لم تنزل منتجات بعد
                <button type="button" className="btn-primary mt-4" onClick={() => setTab('add')}>
                  <span className="inline-flex items-center gap-2">
                    <Plus size={16} /> أضف أول منتج
                  </span>
                </button>
              </div>
            )}
            {products.map((p) => (
              <div key={p.id} className="card flex gap-3 p-3">
                <img src={mediaUrl(p.image_url)} alt="" className="h-20 w-20 rounded-xl object-cover" />
                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    <p className="font-bold">{p.name}</p>
                    <Price value={p.price_egp} />
                  </div>
                  <div className="flex items-center justify-between">
                    <Link to={`/product/${p.id}`} className="text-xs text-purple-500">
                      معاينة
                    </Link>
                    <button
                      type="button"
                      className="rounded-lg bg-soft p-2 text-pink-400"
                      onClick={() => onDeleteProduct(p.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'add' && (
          <form onSubmit={onAddProduct} className="card space-y-3 p-5">
            <h2 className="font-bold">ننزل منتج جديد</h2>
            <div>
              <label className="mb-1 block text-sm text-subtle">اسم المنتج</label>
              <input
                className="input"
                required
                value={productForm.name}
                onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-subtle">السعر (ج.م)</label>
              <input
                className="input"
                type="number"
                min="1"
                step="0.01"
                required
                value={productForm.price_egp}
                onChange={(e) => setProductForm({ ...productForm, price_egp: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-subtle">الفئة</label>
              <select
                className="input"
                value={productForm.category}
                onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm text-subtle">الوصف</label>
              <textarea
                className="input min-h-24"
                value={productForm.description}
                onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-subtle">صورة المنتج</label>
              <label className="btn-ghost inline-flex cursor-pointer items-center gap-2">
                <Upload size={16} />
                {uploading ? 'جاري الرفع...' : 'رفع صورة'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    setUploading(true)
                    try {
                      const url = await uploadImage(file)
                      setProductForm((f) => ({ ...f, image_url: url }))
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'فشل رفع الصورة')
                    } finally {
                      setUploading(false)
                    }
                  }}
                />
              </label>
              {productForm.image_url && (
                <img
                  src={mediaUrl(productForm.image_url)}
                  alt=""
                  className="mt-3 h-28 w-28 rounded-xl object-cover"
                />
              )}
            </div>
            <button className="btn-primary w-full" disabled={savingProduct || uploading}>
              {savingProduct ? 'جاري النشر...' : 'نشر المنتج'}
            </button>
          </form>
        )}

        {tab === 'promo_codes' && (
          <div className="space-y-4">
            <form onSubmit={onSavePromo} className="card space-y-3 p-5">
              <h2 className="font-bold">إضافة كود خصم</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-sm text-subtle">الكود (مثال: SUMMER20)</label>
                  <input
                    className="input uppercase"
                    required
                    value={promoForm.code}
                    onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-subtle">نسبة الخصم %</label>
                  <input
                    className="input"
                    type="number"
                    min="1"
                    max="100"
                    step="0.1"
                    required
                    value={promoForm.discount_percent}
                    onChange={(e) => setPromoForm({ ...promoForm, discount_percent: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-subtle">عدد الاستخدامات (اختياري)</label>
                  <input
                    className="input"
                    type="number"
                    min="1"
                    placeholder="مفتوح"
                    value={promoForm.max_uses}
                    onChange={(e) => setPromoForm({ ...promoForm, max_uses: e.target.value })}
                  />
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="rounded border-line bg-dark"
                  checked={promoForm.is_active}
                  onChange={(e) => setPromoForm({ ...promoForm, is_active: e.target.checked })}
                />
                الكود مفعل ومتاح للاستخدام
              </label>
              <button className="btn-primary">حفظ الكود</button>
            </form>

            <div className="space-y-3">
              {!promoCodes.length && (
                <div className="card p-8 text-center text-muted">لا توجد أكواد خصم</div>
              )}
              {promoCodes.map((p) => (
                <div key={p.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-lg font-bold text-pink-500">{p.code}</span>
                      <span className="rounded-full bg-soft px-2 py-0.5 text-xs font-semibold text-emerald-400">
                        خصم {p.discount_percent}%
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-subtle">
                      تم الاستخدام: {p.used_count} مرات
                      {p.max_uses ? ` من أصل ${p.max_uses}` : ' (بدون حد أقصى)'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="rounded border-line bg-dark"
                        checked={p.is_active}
                        onChange={() => onTogglePromo(p)}
                      />
                      مفعل
                    </label>
                    <button
                      type="button"
                      className="rounded-lg bg-soft p-2 text-pink-400 hover:bg-pink-500/10"
                      onClick={() => onDeletePromo(p.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'settings' && (
          <form onSubmit={onSaveSettings} className="card space-y-3 p-5">
            <h2 className="font-bold">إعدادات البراند</h2>
            <div>
              <label className="mb-1 block text-sm">نبذة عن البراند</label>
              <textarea
                className="input min-h-24"
                value={settings.about}
                onChange={(e) => setSettings({ ...settings, about: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm">الموقع</label>
              <input
                className="input"
                value={settings.location}
                onChange={(e) => setSettings({ ...settings, location: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm">رقم الهاتف / الواتساب</label>
                <input
                  className="input"
                  placeholder="01xxxxxxxxx"
                  value={settings.contact_phone}
                  onChange={(e) => setSettings({ ...settings, contact_phone: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm">البريد الإلكتروني للتواصل</label>
                <input
                  className="input"
                  type="email"
                  placeholder="brand@example.com"
                  value={settings.contact_email}
                  onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })}
                />
              </div>
            </div>


            <div className="rounded-xl border border-line bg-soft p-4 space-y-3">
              <h3 className="font-bold">الشحن</h3>
              <p className="text-xs text-muted">
                لو بتوفر توصيل، فعّل الخيار وحدد سعر الشحن — هيتحسب على طلبات منتجاتك.
              </p>
              <label className="flex cursor-pointer items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={settings.offers_shipping}
                  onChange={(e) =>
                    setSettings({ ...settings, offers_shipping: e.target.checked })
                  }
                />
                <span>عندي خدمة شحن / توصيل</span>
              </label>
              {settings.offers_shipping && (
                <div>
                  <label className="mb-1 block text-sm">سعر الشحن (ج.م)</label>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    step="1"
                    value={settings.shipping_fee_egp}
                    onChange={(e) =>
                      setSettings({ ...settings, shipping_fee_egp: e.target.value })
                    }
                    required
                  />
                </div>
              )}
            </div>

            <div className="rounded-xl border border-purple-500/30 bg-purple-500/10 p-4 space-y-3">
              <h3 className="font-bold text-purple-200">طرق استلام المدفوعات</h3>
              <p className="text-xs text-muted">الأرقام دي هتظهر للمشتري عند الشراء</p>
              <div>
                <label className="mb-1 block text-sm">رقم فودافون كاش</label>
                <input
                  className="input"
                  placeholder="01xxxxxxxxx"
                  value={settings.vodafone_cash}
                  onChange={(e) => setSettings({ ...settings, vodafone_cash: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm">رقم / حساب InstaPay</label>
                <input
                  className="input"
                  placeholder="01xxxxxxxxx أو username@instapay"
                  value={settings.instapay_number}
                  onChange={(e) => setSettings({ ...settings, instapay_number: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm">الشعار</label>
                <input
                  type="file"
                  accept="image/*"
                  className="text-xs text-subtle"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    const url = await uploadImage(file)
                    setSettings((s) => ({ ...s, logo_url: url }))
                  }}
                />
                {settings.logo_url && (
                  <img src={mediaUrl(settings.logo_url)} alt="" className="mt-2 h-16 w-16 rounded-full object-cover" />
                )}
              </div>
              <div>
                <label className="mb-1 block text-sm">غلاف الصفحة</label>
                <input
                  type="file"
                  accept="image/*"
                  className="text-xs text-subtle"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    const url = await uploadImage(file)
                    setSettings((s) => ({ ...s, cover_url: url }))
                  }}
                />
                {settings.cover_url && (
                  <img src={mediaUrl(settings.cover_url)} alt="" className="mt-2 h-16 w-full rounded-lg object-cover" />
                )}
              </div>
            </div>

            <div className="rounded-xl bg-soft p-4">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <QrCode size={16} /> رمز QR للبراند
              </p>
              <img
                src={`/api/brands/${brand.slug}/qr`}
                alt="QR"
                className="mx-auto w-40 rounded-xl bg-white p-2"
              />
              <p className="mt-2 text-center font-mono text-xs text-pink-500">{brand.brand_code}</p>
            </div>

            {settingsMsg && <p className="text-sm text-emerald-400">{settingsMsg}</p>}
            <button className="btn-primary w-full" disabled={savingSettings}>
              {savingSettings ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
            </button>
          </form>
        )}

        {tab === 'analytics' && brand.subscription_plan?.startsWith('premium_') && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold">تحليلات البراند</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="card p-6 flex flex-col items-center justify-center text-center">
                <p className="text-3xl font-extrabold text-blue-500">{analyticsData?.visits || 0}</p>
                <p className="mt-2 text-sm text-subtle">زيارات البروفايل</p>
              </div>
              <div className="card p-6 flex flex-col items-center justify-center text-center">
                <p className="text-3xl font-extrabold text-pink-500">{analyticsData?.followers || 0}</p>
                <p className="mt-2 text-sm text-subtle">المتابعين</p>
              </div>
            </div>
            
            <div className="card p-6 mt-4">
              <h3 className="font-bold mb-3 text-lg">إشعارات المتابعين</h3>
              <p className="text-sm text-subtle mb-4">
                في الوقت الحالي، يتم إرسال إشعارات تلقائية لمتابعيك بمجرد إضافة منتج جديد. يمكنك الاطمئنان إلى أن المتابعين سيكونون على علم بأحدث منتجاتك فوراً.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
