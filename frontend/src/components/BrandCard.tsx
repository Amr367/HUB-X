import { Link } from 'react-router-dom'
import { BadgeCheck } from 'lucide-react'
import { mediaUrl } from '../api/client'
import type { Brand } from '../api/types'
import { Stars } from './ui'

const CATEGORY_AR: Record<string, string> = {
  clothing: 'ملابس',
  cosmetics: 'مستحضرات',
  accessories: 'إكسسوارات',
  shoes: 'أحذية',
  bags: 'شنط',
  food: 'أكل',
  other: 'أخرى',
}

export default function BrandCard({ brand }: { brand: Brand }) {
  return (
    <Link to={`/brand/${brand.slug}`} className="card min-w-[140px] snap-start overflow-hidden">
      <div className="flex flex-col items-center gap-2 p-3 text-center">
        <img
          src={mediaUrl(brand.logo_url)}
          alt={brand.name}
          className="h-14 w-14 rounded-full object-cover ring-2 ring-purple-500/40"
        />
        <div>
          <p className="text-sm font-bold line-clamp-1 flex items-center justify-center gap-1">
            {brand.name}
            {(brand.is_verified || brand.subscription_plan?.startsWith('premium_')) && (
              <BadgeCheck className="text-blue-500" size={14} />
            )}
          </p>
          <p className="text-xs text-muted">
            {CATEGORY_AR[brand.category] || brand.category}
          </p>
          <div className="mt-1">
            <Stars rating={brand.rating} />
          </div>
        </div>
      </div>
    </Link>
  )
}
