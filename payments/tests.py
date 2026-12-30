import hashlib, hmac, json, time
from types import SimpleNamespace
from unittest.mock import patch
from django.core.management import call_command
from django.test import override_settings
from rest_framework.test import APITestCase
from accounts.models import CustomUser
from products.models import ProductVariant


@override_settings(STRIPE_SECRET_KEY="sk_test_x", STRIPE_WEBHOOK_SECRET="whsec_x")
class StripeReviewDashboardTests(APITestCase):
    def test_paid_order_review_and_permissions(self):
        call_command("seed", verbosity=0)
        user = CustomUser.objects.create_user("a@example.com", "x")
        address = user.addresses.create(full_name="A", phone="1", line1="S", city="C", country="N")
        variant = ProductVariant.objects.get(sku="DEMO-2")
        self.client.force_authenticate(user)
        self.client.post("/api/cart/add/", {"variant": variant.pk})
        with patch("stripe.checkout.Session.create", return_value=SimpleNamespace(id="cs_1", url="https://pay")):
            r = self.client.post("/api/orders/create/", {"shipping_address": address.pk, "payment_method": "stripe"})
        self.assertEqual(r.data["checkout_url"], "https://pay")
        review = {"product": variant.product_id, "rating": 4}
        self.assertEqual(self.client.post("/api/reviews/create/", review).status_code, 400)

        body = json.dumps({"type": "checkout.session.completed",
                           "data": {"object": {"id": "cs_1", "payment_status": "paid"}}})
        t = int(time.time())
        sig = hmac.new(b"whsec_x", f"{t}.{body}".encode(), hashlib.sha256).hexdigest()
        hook = lambda s: self.client.post("/api/payments/stripe/webhook/", body,
                                          content_type="application/json", HTTP_STRIPE_SIGNATURE=s)
        self.assertEqual(hook("bad").status_code, 400)
        self.assertEqual(hook(f"t={t},v1={sig}").status_code, 200)
        order = user.orders.get()
        self.assertEqual((order.status, order.payment.status), ("confirmed", "paid"))
        self.assertEqual(self.client.get("/api/dashboard/overview/").status_code, 403)

        order.status = "delivered"
        order.save()
        self.assertEqual(self.client.post("/api/reviews/create/", review).status_code, 201)
        self.client.force_authenticate(CustomUser.objects.create_superuser("s@example.com", "x"))
        self.assertEqual(self.client.get("/api/dashboard/overview/").data["orders"], 1)
        self.assertEqual(len(self.client.get("/api/dashboard/sales/").data), 1)
