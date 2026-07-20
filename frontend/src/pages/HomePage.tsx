import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Search, ShoppingCart, SlidersHorizontal, Store } from 'lucide-react'
import { api } from '../api/client'
import type { Brand, Category, Product } from '../api/types'
import BrandCard from '../components/BrandCard'
import ProductCard from '../components/ProductCard'
import ThemeToggle from '../components/ThemeToggle'
import { SectionTitle } from '../components/ui'
import { useShop } from '../context/ShopContext'
import { useAuth } from '../context/AuthContext'

export default function HomePage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [brands, setBrands] = useState<Brand[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [activeCat, setActiveCat] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const { cart } = useShop()
  const { user } = useAuth()

  useEffect(() => {
    api<Category[]>('/api/products/categories').then(setCategories).catch(() => {})
    api<Brand[]>('/api/brands?top=true&limit=10').then(setBrands).catch(() => {})
  }, [])

  useEffect(() => {
    const params = new URLSearchParams({ newest: 'true', limit: '12' })
    if (activeCat) params.set('category', activeCat)
    if (q.trim()) params.set('q', q.trim())
    api<Product[]>(`/api/products?${params}`).then(setProducts).catch(() => {})
  }, [activeCat, q])

  const cartCount = cart?.items.reduce((n, i) => n + i.quantity, 0) ?? 0

  return (
    <div className="page">
      <header className="sticky top-0 z-40 border-b border-line chrome px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-purple-500">X-HUB</p>
            <h1 className="text-lg font-extrabold leading-tight">
              {user ? `أهلاً، ${user.full_name.split(' ')[0]}` : 'اكتشف براندات الطلاب'}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {user?.role === 'brand_owner' && (
              <Link to="/dashboard" className="rounded-xl gradient-bg p-2.5 text-white" title="داشبورد البراند">
                <Store size={18} />
              </Link>
            )}
            <Link to="/notifications" className="rounded-xl bg-soft p-2.5">
              <Bell size={18} />
            </Link>
            <Link to="/cart" className="relative rounded-xl bg-soft p-2.5">
              <ShoppingCart size={18} />
              {cartCount > 0 && (
                <span className="absolute -top-1 -end-1 gradient-bg flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 pt-4">
        <div className="relative mb-5">
          <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-faint" size={18} />
          <input
            className="input pe-12 ps-10"
            placeholder="ابحث عن منتج أو براند..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <button type="button" className="absolute end-2 top-1/2 -translate-y-1/2 rounded-lg bg-soft p-2 text-muted">
            <SlidersHorizontal size={16} />
          </button>
        </div>

        <div className="mb-6 flex gap-2 overflow-x-auto hide-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setActiveCat(null)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
              !activeCat ? 'gradient-bg text-white' : 'bg-soft text-subtle'
            }`}
          >
            الكل
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveCat(c.id)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                activeCat === c.id ? 'gradient-bg text-white' : 'bg-soft text-subtle'
              }`}
            >
              <span className="me-1">{c.icon}</span>
              {c.name_ar}
            </button>
          ))}
        </div>

        <SectionTitle title="أفضل البراندات" />
        <div className="mb-8 flex gap-3 overflow-x-auto hide-scrollbar snap-x pb-1">
          {brands.map((b) => (
            <BrandCard key={b.id} brand={b} />
          ))}
          {!brands.length && <p className="text-sm text-faint">لا توجد براندات بعد</p>}
        </div>

        <SectionTitle title="أحدث المنتجات" />
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
        {!products.length && (
          <p className="py-10 text-center text-faint">لا توجد منتجات مطابقة</p>
        )}
      </div>

    </div>
  )
}
