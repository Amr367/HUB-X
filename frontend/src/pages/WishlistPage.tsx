import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import ProductCard from '../components/ProductCard'
import { useAuth } from '../context/AuthContext'
import { useShop } from '../context/ShopContext'

export default function WishlistPage() {
  const { user } = useAuth()
  const { wishlistProducts, loadWishlistProducts } = useShop()

  useEffect(() => {
    if (user) loadWishlistProducts().catch(() => {})
  }, [user, loadWishlistProducts])

  if (!user) {
    return (
      <div className="page flex flex-col items-center justify-center gap-3 px-5">
        <p className="text-muted">سجّل الدخول لعرض المفضلة</p>
        <Link to="/login" className="btn-primary">تسجيل الدخول</Link>
      </div>
    )
  }

  return (
    <div className="page px-4 pt-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="mb-5 text-2xl font-extrabold">المفضلة</h1>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {wishlistProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
        {!wishlistProducts.length && (
          <p className="py-12 text-center text-faint">لا توجد منتجات في المفضلة</p>
        )}
      </div>
    </div>
  )
}
