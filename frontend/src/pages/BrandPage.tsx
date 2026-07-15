import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MapPin, MessageCircle, ArrowRight } from 'lucide-react'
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

      <div className="mx-auto max-w-5xl px-4">
        <div className="-mt-12 flex items-end gap-4">
          <img
            src={mediaUrl(brand.logo_url)}
            alt={brand.name}
            className="h-24 w-24 rounded-2xl object-cover ring-4 ring-bg"
          />
          <div className="flex-1 pb-1">
            <h1 className="text-2xl font-extrabold">{brand.name}</h1>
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

        <a
          href={brand.contact_email ? `mailto:${brand.contact_email}` : '#'}
          className="btn-primary mt-5 flex w-full items-center justify-center gap-2 md:max-w-xs"
        >
          <MessageCircle size={18} />
          تواصل مع البراند
        </a>

        <div className="mt-6 flex gap-2">
          {(['products', 'about'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex-1 rounded-xl py-2.5 text-sm font-bold ${
                tab === t ? 'gradient-bg' : 'bg-soft text-subtle'
              }`}
            >
              {t === 'products' ? 'المنتجات' : 'عن البراند'}
            </button>
          ))}
        </div>

        {tab === 'products' ? (
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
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
    </div>
  )
}
