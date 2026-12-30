import json
import time
import stripe
from django.conf import settings
from django.db import transaction
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from accounts.views import Public
from orders.models import Order
from orders.services import set_status
from .models import Payment


def start(order):
    """Hosted Stripe page: card data never reaches this server. Assumes a 2-decimal currency."""
    try:
        session = stripe.checkout.Session.create(
            api_key=settings.STRIPE_SECRET_KEY, mode="payment", client_reference_id=str(order.pk),
            line_items=[{"quantity": 1, "price_data": {
                "currency": order.currency.lower(), "unit_amount": int(order.total * 100),
                "product_data": {"name": f"Order #{order.pk}"}}}],
            success_url=f"{settings.FRONTEND_URL}/account/orders/{order.pk}",
            cancel_url=f"{settings.FRONTEND_URL}/account/orders/{order.pk}",
            expires_at=int(time.time()) + 31 * 60,
        )
    except stripe.StripeError:
        raise ValidationError("Online payment is unavailable. Please try again.")
    Payment.objects.filter(order=order).update(method="stripe", provider_id=session.id, checkout_url=session.url)


def expire(order):
    p = order.payment
    if p.method == "stripe" and p.status == "pending":
        try:
            stripe.checkout.Session.expire(p.provider_id, api_key=settings.STRIPE_SECRET_KEY)
        except stripe.StripeError:
            raise ValidationError("Payment is in progress. Try again shortly.")


class Webhook(Public):
    def post(self, request):
        if not settings.STRIPE_WEBHOOK_SECRET:
            return Response(status=404)
        body = request.body
        try:
            stripe.Webhook.construct_event(body, request.headers.get("Stripe-Signature", ""), settings.STRIPE_WEBHOOK_SECRET)
        except (ValueError, stripe.SignatureVerificationError):
            return Response(status=400)
        event = json.loads(body)
        session = event["data"]["object"]
        with transaction.atomic():
            p = Payment.objects.select_for_update().filter(provider_id=session.get("id"), method="stripe").first()
            if not p:
                return Response()
            order = Order.objects.select_for_update().get(pk=p.order_id)
            paid = event["type"] in ("checkout.session.completed", "checkout.session.async_payment_succeeded") \
                and session.get("payment_status") == "paid"
            if paid and p.status != "paid":
                p.status = "refund_due" if order.status == "cancelled" else "paid"
                p.save(update_fields=["status"])
                if p.status == "paid" and order.status == "pending":
                    set_status(order.pk, "confirmed", True)
            elif event["type"] in ("checkout.session.expired", "checkout.session.async_payment_failed") \
                    and order.status == "pending" and p.status == "pending":
                set_status(order.pk, "cancelled", False)
        return Response()
