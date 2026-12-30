from django.core.management import call_command
from rest_framework.test import APITestCase
from accounts.models import CustomUser


class CoreTests(APITestCase):
    def setUp(self):
        call_command("seed", verbosity=0)

    def test_filters(self):
        r = self.client.get("/api/products/?on_sale=true&max_price=60&in_stock=true")
        self.assertEqual([p["name"] for p in r.data["results"]], ["Linen Overshirt"])

    def test_only_admin_writes(self):
        self.client.force_authenticate(CustomUser.objects.create_user("c@example.com", "x"))
        self.assertEqual(self.client.post("/api/categories/", {"name": "New"}).status_code, 403)
        self.client.force_authenticate(CustomUser.objects.create_superuser("s@example.com", "x"))
        self.assertEqual(self.client.post("/api/categories/", {"name": "New"}).status_code, 201)
