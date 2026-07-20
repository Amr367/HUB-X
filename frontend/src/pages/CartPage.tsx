import { Link, useNavigate } from 'react-router-dom'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { mediaUrl } from '../api/client'
import { Price } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useShop } from '../context/ShopContext'

export default function CartPage() {
  const { cart, updateCart } = useShop()
  const { user } = useAuth()
  const navigate = useNavigate()

  if (!user) {
    return (
      <div className="page flex flex-col items-center justify-center gap-3 px-5">
        <p className="text-muted">سجّل الدخول لعرض السلة</p>
        <Link to="/login" className="btn-primary">تسجيل الدخول</Link>
      </div>
    )
  }

  const items = cart?.items ?? []

  return (
    <div className="page px-4 pt-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="mb-5 text-2xl font-extrabold">سلة التسوق</h1>
        {!items.length ? (
          <div className="card p-8 text-center text-muted">
            السلة فارغة
            <Link to="/" className="mt-4 block text-pink-400">تصفّح المنتجات</Link>
          </div>
        ) : (
          <div className="lg:grid lg:grid-cols-3 lg:gap-8 items-start">
            <div className="lg:col-span-2 space-y-3">
              {items.map((item) => (
                <div key={item.id} className="card flex gap-3 p-3">
                  <img
                    src={mediaUrl(item.product.image_url)}
                    alt=""
                    className="h-20 w-20 rounded-xl object-cover"
                  />
                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <p className="font-bold line-clamp-1">{item.product.name}</p>
                      <Price value={item.product.price_egp} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 rounded-xl bg-soft px-2 py-1">
                        <button type="button" onClick={() => updateCart(item.product_id, item.quantity - 1)}>
                          {item.quantity === 1 ? <Trash2 size={14} /> : <Minus size={14} />}
                        </button>
                        <span className="min-w-6 text-center text-sm font-bold">{item.quantity}</span>
                        <button type="button" onClick={() => updateCart(item.product_id, item.quantity + 1)}>
                          <Plus size={14} />
                        </button>
                      </div>
                      <Price value={item.product.price_egp * item.quantity} />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 lg:mt-0 card p-4 space-y-4">
              <h3 className="font-bold text-base border-b border-line pb-2">ملخص الحساب</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-subtle">
                  <span>المجموع الفرعي</span>
                  <Price value={cart!.subtotal_egp} />
                </div>
                <div className="flex justify-between text-subtle">
                  <span>الشحن</span>
                  {cart!.shipping_fee_egp > 0 ? (
                    <Price value={cart!.shipping_fee_egp} />
                  ) : (
                    <span>بدون شحن</span>
                  )}
                </div>
                <div className="flex justify-between border-t border-line pt-2 text-base font-bold">
                  <span>الإجمالي</span>
                  <Price value={cart!.total_egp} />
                </div>
              </div>

              <button type="button" className="btn-primary w-full" onClick={() => navigate('/checkout')}>
                ادفع الآن — إتمام الطلب
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
