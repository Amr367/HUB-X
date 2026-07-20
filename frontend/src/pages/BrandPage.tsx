import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MapPin, MessageCircle, ArrowRight, Phone, Mail, X, BadgeCheck, UserPlus, UserCheck } from 'lucide-react'
import { api, mediaUrl } from '../api/client'
import type { Brand, Product } from '../api/types'
import ProductCard from '../components/ProductCard'
import { Stars } from '../components/ui'

export default function BrandPage() {
  const { slug } = useParams()
  const [brand, setBrand] = useState<Brand | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [tab, setTab] = useState<'products' | 'about'>('products')
  const [error, setError] = useState('')
  const [showContactModal, setShowContactModal] = useState(false)
  const [isFollowing, setIsFollowing] = useState(false)

  // Record visit on mount
  useEffect(() => {
    if (brand?.id) {
      api(`/api/brands/${brand.id}/visit`, { method: 'POST' }).catch(() => {})
    }
  }, [brand?.id])

  useEffect(() => {
    if (!slug) return
    api<Brand>(`/api/brands/${slug}`)
      .then(setBrand)
      .catch((e) => setError(e.message))
    api<Product[]>(`/api/brands/${slug}/products`).then(setProducts).catch(() => {})
  }, [slug])

  if (error) {
    return (
      <div className="page flex items-center justify-center px-5">
        <p className="text-pink-400">{error}</p>
      </div>
    )
  }

  if (!brand) {
    return (
      <div className="page flex items-center justify-center">
        <p className="text-muted">جاري التحميل...</p>
      </div>
    )
  }

  // Format phone number for WhatsApp link (e.g. 01012345678 -> 201012345678)
  const cleanPhone = (brand.contact_phone || brand.vodafone_cash || '').replace(/\D/g, '')
  const formattedPhone = cleanPhone.startsWith('0') ? `2${cleanPhone}` : cleanPhone
  const whatsappUrl = formattedPhone
    ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(`مرحباً، أود الاستفسار عن براند ${brand.name}`)}`
    : null

  const hasContactInfo = Boolean(whatsappUrl || brand.contact_phone || brand.contact_email)

  return (
    <div className="page pb-24">
      <div className="relative">
        <img
          src={mediaUrl(brand.cover_url)}
          alt=""
          className="h-44 w-full object-cover md:h-56"
        />
        <div className="absolute inset-0 brand-scrim" />
        <Link to="/" className="absolute start-4 top-4 rounded-full scrim p-2 text-white backdrop-blur">
          <ArrowRight size={18} />
        </Link>
      </div>

      <div className="mx-auto max-w-6xl px-4 relative z-10">
        <div className="-mt-12 flex items-end gap-4">
          <img
            src={mediaUrl(brand.logo_url)}
            alt={brand.name}
            className="h-24 w-24 rounded-2xl object-cover ring-4 ring-bg"
          />
          <div className="flex-1 pb-1">
            <h1 className="text-2xl font-extrabold flex flex-wrap items-center gap-2">
              <span>{brand.name}</span>
              {(brand.is_verified || brand.subscription_plan?.startsWith('premium_')) && (
                <BadgeCheck className="text-blue-500 shrink-0" size={24} />
              )}
            </h1>
            <p className="text-sm text-purple-500">{brand.category}</p>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted">
              <Stars rating={brand.rating} />
              <span>({brand.review_count} تقييم)</span>
              {brand.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin size={14} /> {brand.location}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 flex gap-3 flex-wrap">
          <button
            type="button"
            onClick={async () => {
              try {
                const res = await api<{ following: boolean }>(`/api/brands/${brand.id}/follow`, { method: 'POST' })
                setIsFollowing(res.following)
              } catch (e: any) {
                if (e.message.includes('غير صالح') || e.message.includes('غير موجود') || e.message === 'Not Found') {
                   alert('يجب تسجيل الدخول أولاً')
                } else {
                   alert(e.message || 'يجب تسجيل الدخول أولاً')
                }
              }
            }}
            className={`btn flex items-center justify-center gap-2 flex-1 md:flex-none md:w-[150px] py-2.5 rounded-xl font-bold transition-all ${
              isFollowing ? 'bg-soft text-white border border-white/10' : 'bg-pink-600/20 text-pink-500 hover:bg-pink-600/30'
            }`}
          >
            {isFollowing ? (
              <>
                <UserCheck size={18} />
                تتابع
              </>
            ) : (
              <>
                <UserPlus size={18} />
                متابعة
              </>
            )}
          </button>
          
          <button
            type="button"
            onClick={() => setShowContactModal(true)}
            className="btn-primary flex-[2] flex items-center justify-center gap-2 md:max-w-xs py-2.5"
          >
            <MessageCircle size={18} />
            تواصل مع البراند
          </button>
        </div>

        <div className="mt-6 flex gap-2 max-w-md">
          {(['products', 'about'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex-1 rounded-xl py-2.5 text-sm font-bold ${
                tab === t ? 'gradient-bg text-white' : 'bg-soft text-subtle'
              }`}
            >
              {t === 'products' ? 'المنتجات' : 'عن البراند'}
            </button>
          ))}
        </div>

        {tab === 'products' ? (
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
            {!products.length && (
              <p className="col-span-full py-8 text-center text-faint">لا توجد منتجات بعد</p>
            )}
          </div>
        ) : (

          <div className="card mt-4 p-5 text-subtle leading-7">
            <p>{brand.about || 'لا توجد نبذة بعد.'}</p>
            <p className="mt-4 font-mono text-xs text-pink-500">{brand.brand_code}</p>
            <img
              src={`/api/brands/${brand.slug}/qr`}
              alt="QR"
              className="mt-4 w-36 rounded-xl bg-white p-2"
            />
          </div>
        )}
      </div>

      {/* Contact Options Modal */}
      {showContactModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="card w-full max-w-sm space-y-4 p-5 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-bold text-lg">تواصل مع {brand.name}</h3>
              <button
                type="button"
                onClick={() => setShowContactModal(false)}
                className="text-muted hover:text-white p-1"
              >
                <X size={20} />
              </button>
            </div>

            {!hasContactInfo ? (
              <p className="py-4 text-center text-sm text-muted">
                لم يقم صاحب البراند بإضافة وسائل تواصل حتى الآن.
              </p>
            ) : (
              <div className="space-y-3 pt-1">
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-3 w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-4 rounded-xl transition-all text-sm"
                  >
                    <MessageCircle size={18} />
                    مراسلة عبر الواتساب (WhatsApp)
                  </a>
                )}

                {brand.contact_phone && (
                  <a
                    href={`tel:${brand.contact_phone}`}
                    className="flex items-center justify-center gap-3 w-full bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 dark:text-purple-300 font-bold py-3.5 px-4 rounded-xl transition-all text-sm border border-purple-500/30 shadow-sm"
                  >
                    <Phone size={18} className="text-purple-500 dark:text-purple-400" />
                    اتصال هاتفي ({brand.contact_phone})
                  </a>
                )}

                {brand.contact_email && (
                  <a
                    href={`mailto:${brand.contact_email}`}
                    className="flex items-center justify-center gap-3 w-full bg-pink-500/10 hover:bg-pink-500/20 text-pink-500 dark:text-pink-400 font-bold py-3.5 px-4 rounded-xl transition-all text-sm border border-pink-500/30 shadow-sm"
                  >
                    <Mail size={18} className="text-pink-500 dark:text-pink-400" />
                    إرسال بريد إلكتروني ({brand.contact_email})
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
