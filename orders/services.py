"""All money and stock logic lives here; the client never supplies prices."""
from decimal import Decimal, ROUND_HALF_UP
from django.conf import settings
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from cart.models import Cart
from coupons.models import Coupon
from notifications.models import Notification
from payments.models import Payment
from products.models import Product, ProductVariant
from .models import Order

ZERO = Decimal("0.00")


def round_money(value):
    return value.quantize(Decimal("0.01"), ROUND_HALF_UP)


def find_coupon(code, user, subtotal):
    c = Coupon.objects.select_for_update().filter(code=code.strip().upper(), is_active=True).first()
    now = timezone.now()
    if (not c or (c.starts_at and now < c.starts_at) or (c.ends_at and now > c.ends_at)
            or (c.usage_limit is not None and c.used_count >= c.usage_limit)
            or Order.objects.filter(user=user, coupon=c).exclude(status="cancelled").count() >= c.per_user_limit):
        raise ValidationError({"coupon": "This coupon is not available."})
    if subtotal < c.min_subtotal:
        raise ValidationError({"coupon": f"Minimum spend is {c.min_subtotal}."})
    return c


@transaction.atomic
def quote(user, items, code="", delivery="standard"):
    if delivery not in settings.SHIPPING_RATES:
        raise ValidationError({"delivery": "Unknown delivery method."})
    subtotal = sum((i.variant.product.final_price * i.quantity for i in items), ZERO)
    coupon = find_coupon(code, user, subtotal) if code else None
    discount = ZERO
    if coupon:
        raw = subtotal * coupon.value / 100 if coupon.kind == "percent" else coupon.value
        discount = min(round_money(raw), subtotal)
    net = subtotal - discount
    free = delivery == "standard" and settings.FREE_SHIPPING_MIN and net >= settings.FREE_SHIPPING_MIN
    shipping = ZERO if free or not items else settings.SHIPPING_RATES[delivery]
    tax = round_money(net * settings.TAX_PERCENT / 100)
    totals = {"subtotal": subtotal, "discount": discount, "shipping": shipping, "tax": tax, "total": net + shipping + tax}
    return totals, coupon


@transaction.atomic
def place_order(user, shipping_address, billing_address, code, delivery):
    cart = Cart.objects.select_for_update().filter(user=user).first()
    items = list(cart.items.select_related("variant__product").order_by("variant_id")) if cart else []
    if not items:
        raise ValidationError("Your cart is empty.")
    totals, coupon = quote(user, items, code, delivery)
    order = Order.objects.create(
        user=user, coupon=coupon, delivery_method=delivery, currency=settings.CURRENCY,
        shipping_address=shipping_address, billing_address=billing_address, **totals)
    for item in items:
        v, p = item.variant, item.variant.product
        # Conditional update: cannot oversell, even with concurrent checkouts.
        if not p.is_published or not ProductVariant.objects.filter(
                pk=v.pk, stock__gte=item.quantity).update(stock=F("stock") - item.quantity):
            raise ValidationError(f"{p.name} is not available in that quantity.")
        Product.objects.filter(pk=p.pk).update(sold_count=F("sold_count") + item.quantity)
        order.items.create(variant=v, product_name=p.name, sku=v.sku, size=v.size, color=v.color,
                           unit_price=p.final_price, quantity=item.quantity)
    if coupon:
        Coupon.objects.filter(pk=coupon.pk).update(used_count=F("used_count") + 1)
    Payment.objects.create(order=order, amount=order.total)
    cart.items.all().delete()
    Notification.objects.create(user=user, message=f"Order #{order.pk} placed.")
    return order


NEXT = {"pending": "confirmed", "confirmed": "processing", "processing": "shipped", "shipped": "delivered"}


@transaction.atomic
def set_status(order_id, status, by_staff):
    order = Order.objects.select_for_update().get(pk=order_id)
    cancellable = ["pending", "confirmed"] + (["processing"] if by_staff else [])
    if status == "cancelled" and order.status in cancellable:
        for item in order.items.select_related("variant"):
            if item.variant:
                ProductVariant.objects.filter(pk=item.variant_id).update(stock=F("stock") + item.quantity)
                Product.objects.filter(pk=item.variant.product_id).update(sold_count=F("sold_count") - item.quantity)
        if order.coupon_id:
            Coupon.objects.filter(pk=order.coupon_id).update(used_count=F("used_count") - 1)
        Payment.objects.filter(order=order, status="paid").update(status="refund_due")
        Payment.objects.filter(order=order, status="pending").update(status="cancelled")
    elif not (by_staff and NEXT.get(order.status) == status):
        raise ValidationError(f"Cannot change a {order.status} order to {status}.")
    elif Payment.objects.filter(order=order, method="stripe").exclude(status="paid").exists():
        raise ValidationError("This order has not been paid.")
    elif status == "delivered":
        Payment.objects.filter(order=order, method="cod").update(status="paid")
    order.status = status
    order.save(update_fields=["status"])
    Notification.objects.create(user_id=order.user_id, message=f"Order #{order.pk} is {status}.")
    return order
