from django.conf import settings
from django.db import models

money = dict(max_digits=12, decimal_places=2)


class Order(models.Model):
    STATUSES = [(s, s.title()) for s in ("pending", "confirmed", "processing", "shipped", "delivered", "cancelled")]
    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.PROTECT, related_name="orders")
    status = models.CharField(max_length=10, choices=STATUSES, default="pending", db_index=True)
    currency = models.CharField(max_length=3)
    subtotal = models.DecimalField(**money)
    discount = models.DecimalField(**money)
    shipping = models.DecimalField(**money)
    tax = models.DecimalField(**money)
    total = models.DecimalField(**money)
    coupon = models.ForeignKey("coupons.Coupon", models.SET_NULL, null=True, blank=True)
    delivery_method = models.CharField(max_length=20)
    shipping_address = models.JSONField()
    billing_address = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-id"]


class OrderItem(models.Model):
    order = models.ForeignKey(Order, models.CASCADE, related_name="items")
    variant = models.ForeignKey("products.ProductVariant", models.SET_NULL, null=True)
    product_name = models.CharField(max_length=160)
    sku = models.CharField(max_length=40)
    size = models.CharField(max_length=20, blank=True)
    color = models.CharField(max_length=30, blank=True)
    unit_price = models.DecimalField(**money)
    quantity = models.PositiveIntegerField()
