from django.core.management import call_command
from rest_framework.test import APITestCase
from accounts.models import CustomUser
from coupons.models import Coupon
from products.models import ProductVariant


class CheckoutTests(APITestCase):
    def test_checkout_cancel_and_stock(self):
        call_command("seed", verbosity=0)
        Coupon.objects.create(code="save10", kind="percent", value=10)
        user = CustomUser.objects.create_user("a@example.com", "x")
        address = user.addresses.create(full_name="A", phone="1", line1="S", city="C", country="N")
        variant = ProductVariant.objects.get(sku="DEMO-2")  # price 89.00
        self.client.force_authenticate(user)
        add = lambda q: self.client.post("/api/cart/add/", {"variant": variant.pk, "quantity": q})
        self.assertEqual(add(99).status_code, 400)
        self.assertEqual(add(2).status_code, 200)
        body = {"shipping_address": address.pk, "coupon": "SAVE10"}
        r = self.client.post("/api/orders/create/", body)
        self.assertEqual((r.status_code, r.data["discount"]), (201, "17.80"))
        variant.refresh_from_db()
        self.assertEqual(variant.stock, 23)
        url = f"/api/orders/{r.data['id']}/"
        self.assertEqual(self.client.post(url + "set-status/", {"status": "confirmed"}).status_code, 403)
        self.assertEqual(self.client.post(url + "cancel/").status_code, 200)
        self.assertEqual(self.client.post(url + "cancel/").status_code, 400)
        variant.refresh_from_db()
        self.assertEqual(variant.stock, 25)
        self.client.force_authenticate(CustomUser.objects.create_user("b@example.com", "x"))
        self.assertEqual(self.client.get(url).status_code, 404)
