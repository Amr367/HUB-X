import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api } from '../api/client'
import type { Cart, Product } from '../api/types'
import { useAuth } from './AuthContext'

interface ShopContextValue {
  cart: Cart | null
  wishlistIds: Set<number>
  refreshCart: () => Promise<void>
  refreshWishlist: () => Promise<void>
  addToCart: (productId: number) => Promise<void>
  updateCart: (productId: number, quantity: number) => Promise<void>
  toggleWishlist: (productId: number) => Promise<void>
  wishlistProducts: Product[]
  loadWishlistProducts: () => Promise<void>
}

const emptyCart: Cart = { items: [], subtotal_egp: 0, shipping_fee_egp: 0, total_egp: 0 }
const ShopContext = createContext<ShopContextValue | null>(null)

export function ShopProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [cart, setCart] = useState<Cart | null>(null)
  const [wishlistIds, setWishlistIds] = useState<Set<number>>(new Set())
  const [wishlistProducts, setWishlistProducts] = useState<Product[]>([])

  const refreshCart = useCallback(async () => {
    if (!user) {
      setCart(emptyCart)
      return
    }
    try {
      const c = await api<Cart>('/api/cart')
      setCart(c)
    } catch {
      setCart(emptyCart)
    }
  }, [user])

  const refreshWishlist = useCallback(async () => {
    if (!user) {
      setWishlistIds(new Set())
      return
    }
    try {
      const ids = await api<number[]>('/api/wishlist/ids')
      setWishlistIds(new Set(ids))
    } catch {
      setWishlistIds(new Set())
    }
  }, [user])

  const loadWishlistProducts = useCallback(async () => {
    if (!user) {
      setWishlistProducts([])
      return
    }
    const products = await api<Product[]>('/api/wishlist')
    setWishlistProducts(products)
  }, [user])

  useEffect(() => {
    refreshCart()
    refreshWishlist()
  }, [refreshCart, refreshWishlist])

  const addToCart = useCallback(
    async (productId: number) => {
      const c = await api<Cart>(`/api/cart/add/${productId}`, { method: 'POST' })
      setCart(c)
    },
    [],
  )

  const updateCart = useCallback(async (productId: number, quantity: number) => {
    const c = await api<Cart>('/api/cart', {
      method: 'POST',
      body: JSON.stringify({ product_id: productId, quantity }),
    })
    setCart(c)
  }, [])

  const toggleWishlist = useCallback(async (productId: number) => {
    const products = await api<Product[]>(`/api/wishlist/${productId}`, { method: 'POST' })
    setWishlistProducts(products)
    setWishlistIds(new Set(products.map((p) => p.id)))
  }, [])

  const value = useMemo(
    () => ({
      cart,
      wishlistIds,
      refreshCart,
      refreshWishlist,
      addToCart,
      updateCart,
      toggleWishlist,
      wishlistProducts,
      loadWishlistProducts,
    }),
    [
      cart,
      wishlistIds,
      refreshCart,
      refreshWishlist,
      addToCart,
      updateCart,
      toggleWishlist,
      wishlistProducts,
      loadWishlistProducts,
    ],
  )

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>
}

export function useShop() {
  const ctx = useContext(ShopContext)
  if (!ctx) throw new Error('useShop outside provider')
  return ctx
}
