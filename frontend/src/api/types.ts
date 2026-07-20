export type UserRole = 'student' | 'brand_owner' | 'regular' | 'admin'

export interface User {
  id: number
  full_name: string
  email: string
  phone?: string | null
  role: UserRole
  university_name?: string | null
  student_id?: string | null
}

export type BrandStatus = 'pending_subscription' | 'active' | 'rejected' | 'suspended'

export interface Brand {
  id: number
  name: string
  slug: string
  category: string
  logo_url?: string | null
  cover_url?: string | null
  about?: string | null
  location?: string | null
  rating: number
  review_count: number
  brand_code: string
  contact_phone?: string | null
  contact_email?: string | null
  vodafone_cash?: string | null
  instapay_number?: string | null
  offers_shipping?: boolean
  shipping_fee_egp?: number
  status?: BrandStatus
  subscription_fee_egp?: number | null
  subscription_payment_method?: PaymentMethod | null
  subscription_paid_to?: string | null
  subscription_note?: string | null
  activated_at?: string | null
  subscription_expires_at?: string | null
  subscription_days?: number | null
  subscription_kind?: string | null
  subscription_plan?: string | null
  is_verified?: boolean
  subscription_transfer_number?: string | null
  subscription_payment_proof_url?: string | null
}

export interface Product {
  id: number
  brand_id: number
  name: string
  description?: string | null
  price_egp: number
  image_url?: string | null
  category?: string | null
  rating: number
  brand_name?: string | null
  brand_slug?: string | null
  vodafone_cash?: string | null
  instapay_number?: string | null
  offers_shipping?: boolean
  shipping_fee_egp?: number
}

export interface CartItem {
  id: number
  product_id: number
  quantity: number
  product: Product
}

export interface Cart {
  items: CartItem[]
  subtotal_egp: number
  shipping_fee_egp: number
  total_egp: number
}

export interface Workshop {
  id: number
  title: string
  instructor: string
  mode: 'online' | 'in_person'
  event_date: string
  duration: string
  price_egp: number
  cover_url?: string | null
  description?: string | null
  is_booked: boolean
}

export interface Bazaar {
  id: number
  name: string
  university: string
  location: string
  event_date: string
  event_time?: string | null
  vendor_count: number
  cover_url?: string | null
  description?: string | null
  is_registered: boolean
}

export interface Notification {
  id: number
  title: string
  body: string
  type: string
  is_read: boolean
  created_at: string
}

export interface Category {
  id: string
  name_ar: string
  icon: string
}

export interface Order {
  id: number
  status: 'pending' | 'confirmed' | 'cancelled' | 'shipped'
  payment_method: string
  brand_id?: number | null
  payment_destination?: string | null
  buyer_note?: string | null
  payment_proof_url?: string | null
  buyer_rating?: number | null
  buyer_review?: string | null
  buyer_name?: string | null
  buyer_email?: string | null
  subtotal_egp: number
  shipping_fee_egp: number
  total_egp: number
  created_at: string
  confirmed_at?: string | null
  items: {
    product_id: number
    product_name: string
    unit_price_egp: number
    quantity: number
  }[]
  discount_amount_egp?: number
}

export type PaymentMethod = 'vodafone_cash' | 'instapay' | 'fawry' | 'card' | 'cod'

export interface RegisteredStudent {
  id: number
  full_name: string
  university_name: string
  student_id: string
  email: string
  phone: string
  payment_method: string
  registered_at: string
}

export interface PromoCode {
  id: number
  brand_id: number
  code: string
  discount_percent: number
  max_uses: number | null
  used_count: number
  is_active: boolean
  created_at: string
}
