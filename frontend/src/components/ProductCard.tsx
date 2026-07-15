import { Link } from 'react-router-dom'
import { Heart } from 'lucide-react'
import { mediaUrl } from '../api/client'
import type { Product } from '../api/types'
import { Price, Stars } from './ui'
import { useShop } from '../context/ShopContext'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'

export default function ProductCard({ product }: { product: Product }) {
  const { wishlistIds, toggleWishlist } = useShop()
  const { user } = useAuth()
  const navigate = useNavigate()
  const liked = wishlistIds.has(product.id)

  return (
    <div className="card relative overflow-hidden">
      <Link to={`/product/${product.id}`}>
        <img
          src={mediaUrl(product.image_url)}
          alt={product.name}
          className="aspect-square w-full object-cover"
        />
      </Link>
      <button
        type="button"
        className="absolute start-2 top-2 rounded-full scrim p-2 text-white backdrop-blur"
        onClick={(e) => {
          e.preventDefault()
          if (!user) {
            navigate('/onboarding')
            return
          }
          toggleWishlist(product.id)
        }}
      >
        <Heart size={16} className={liked ? 'fill-pink-500 text-pink-500' : 'text-white'} />
      </button>
      <div className="space-y-1 p-3">
        <Link to={`/product/${product.id}`} className="block text-sm font-bold line-clamp-1">
          {product.name}
        </Link>
        {product.brand_name && (
          <p className="text-xs text-muted">{product.brand_name}</p>
        )}
        <div className="flex items-center justify-between">
          <Price value={product.price_egp} />
          <Stars rating={product.rating} />
        </div>
      </div>
    </div>
  )
}
