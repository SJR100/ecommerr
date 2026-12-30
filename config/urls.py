from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from accounts.views import AddressViewSet
from cart import views as cart
from wishlist import views as wishlist
from coupons.views import CouponViewSet
from orders.views import OrderViewSet
from dashboard import views as dash
from notifications import views as notes
from payments.stripe_gateway import Webhook
from reviews.views import ReviewViewSet
from categories.views import CategoryViewSet
from products.views import BrandViewSet, ProductViewSet

router = DefaultRouter()
router.register("addresses", AddressViewSet, basename="address")
router.register("coupons", CouponViewSet)
router.register("orders", OrderViewSet, basename="order")
router.register("reviews", ReviewViewSet, basename="review")
router.register("banners", dash.BannerViewSet, basename="banner")
router.register("categories", CategoryViewSet)
router.register("brands", BrandViewSet)
router.register("products", ProductViewSet)

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/cart/", cart.CartView.as_view()),
    path("api/cart/add/", cart.Add.as_view()),
    path("api/cart/update/", cart.Update.as_view()),
    path("api/cart/remove/<int:pk>/", cart.Remove.as_view()),
    path("api/wishlist/", wishlist.WishlistView.as_view()),
    path("api/wishlist/add/", wishlist.Add.as_view()),
    path("api/wishlist/remove/<int:pk>/", wishlist.Remove.as_view()),
    path("api/orders/create/", OrderViewSet.as_view({"post": "create_order"}, permission_classes=OrderViewSet.permission_classes)),
    path("api/reviews/create/", ReviewViewSet.as_view({"post": "create"})),
    path("api/payments/stripe/webhook/", Webhook.as_view()),
    path("api/notifications/", notes.Notes.as_view()),
    path("api/notifications/<int:pk>/read/", notes.MarkRead.as_view()),
    path("api/newsletter/subscribe/", notes.Subscribe.as_view()),
    path("api/newsletter/subscribers/", notes.Subscribers.as_view()),
    path("api/dashboard/overview/", dash.Overview.as_view()),
    path("api/dashboard/sales/", dash.Sales.as_view()),
    path("api/dashboard/recent-orders/", dash.RecentOrders.as_view()),
    path("api/dashboard/customers/", dash.Customers.as_view()),
    path("api/dashboard/customers/<int:pk>/", dash.Customer.as_view()),
    path("api/", include(router.urls)),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
