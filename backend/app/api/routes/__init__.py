from fastapi import APIRouter

from app.api.routes import (
    auth,
    brands,
    products,
    cart,
    wishlist,
    orders,
    workshops,
    bazaars,
    notifications,
    uploads,
    admin,
    promo_codes,
)

api_router = APIRouter(prefix="/api")
api_router.include_router(auth.router)
api_router.include_router(brands.router)
api_router.include_router(products.router)
api_router.include_router(cart.router)
api_router.include_router(wishlist.router)
api_router.include_router(orders.router)
api_router.include_router(workshops.router)
api_router.include_router(bazaars.router)
api_router.include_router(notifications.router)
api_router.include_router(uploads.router)
api_router.include_router(admin.router)
api_router.include_router(promo_codes.router)
