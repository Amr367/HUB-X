import { Star } from 'lucide-react'
import type { ReactNode } from 'react'

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-amber-400 text-sm">
      <Star size={14} fill="currentColor" />
      <span className="text-subtle">{rating.toFixed(1)}</span>
    </span>
  )
}

export function Price({ value }: { value: number }) {
  return (
    <span className="font-bold gradient-text">
      {value.toLocaleString('ar-EG')} ج.م
    </span>
  )
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-lg font-bold">{title}</h2>
      {action}
    </div>
  )
}
