from datetime import timedelta
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework import generics, permissions, serializers
from rest_framework.response import Response
from rest_framework.views import APIView
from accounts.models import CustomUser
from categories.views import AdminWriteViewSet
from orders.models import Order
from orders.views import OrderSerializer
from payments.models import Payment
from products.models import Product, ProductVariant
from .models import Banner


class BannerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Banner
        fields = "__all__"


class BannerViewSet(AdminWriteViewSet):
    serializer_class = BannerSerializer

    def get_queryset(self):
        return Banner.objects.all() if self.request.user.is_staff else Banner.objects.filter(is_active=True)


class Admin(APIView):
    permission_classes = [permissions.IsAdminUser]


class Overview(Admin):
    def get(self, request):
        return Response({
            "revenue": str(Payment.objects.filter(status="paid").aggregate(s=Sum("amount"))["s"] or 0),
            "orders": Order.objects.count(),
            "pending": Order.objects.filter(status="pending").count(),
            "completed": Order.objects.filter(status="delivered").count(),
            "customers": CustomUser.objects.filter(is_staff=False).count(),
            "products": Product.objects.count(),
            "low_stock": list(ProductVariant.objects.filter(stock__lte=5).order_by("stock").values(
                "sku", "stock", "product__name")[:20]),
            "best_sellers": list(Product.objects.filter(sold_count__gt=0).order_by("-sold_count").values(
                "id", "name", "sold_count")[:5]),
        })


class Sales(Admin):
    def get(self, request):
        days = serializers.IntegerField(min_value=1, max_value=365).run_validation(request.query_params.get("days", 30))
        rows = (Payment.objects.filter(status="paid", created_at__gte=timezone.now() - timedelta(days=days))
                .annotate(date=TruncDate("created_at")).values("date")
                .annotate(revenue=Sum("amount"), orders=Count("id")).order_by("date"))
        return Response([{**r, "revenue": str(r["revenue"])} for r in rows])


class RecentOrders(Admin):
    def get(self, request):
        qs = Order.objects.select_related("user", "payment").prefetch_related("items")[:10]
        return Response(OrderSerializer(qs, many=True).data)


class CustomerSerializer(serializers.ModelSerializer):
    order_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = CustomUser
        fields = ["id", "email", "full_name", "is_active", "date_joined", "order_count"]
        read_only_fields = ["email", "full_name", "date_joined"]


customers = CustomUser.objects.filter(is_staff=False).annotate(order_count=Count("orders")).order_by("-id")


class Customers(generics.ListAPIView):
    queryset = customers
    serializer_class = CustomerSerializer
    permission_classes = [permissions.IsAdminUser]


class Customer(generics.RetrieveUpdateAPIView):
    queryset = customers
    serializer_class = CustomerSerializer
    permission_classes = [permissions.IsAdminUser]
