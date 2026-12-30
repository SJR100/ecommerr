import re
from django.core import mail
from django.core.cache import cache
from rest_framework.test import APITestCase
from .models import CustomUser

AJAX = {"HTTP_X_REQUESTED_WITH": "XMLHttpRequest"}
PASSWORD = "Str0ng-pass-123"


class AuthTests(APITestCase):
    def setUp(self):
        cache.clear()

    def post(self, path, data=None, **extra):
        return self.client.post(f"/api/auth/{path}/", data or {}, **extra)

    def link(self):
        return dict(re.findall(r"(uid|token)=([^&\s]+)", mail.outbox[-1].body))

    def test_verify_login_reset_revokes_session(self):
        creds = {"email": "a@example.com", "password": PASSWORD}
        self.assertEqual(self.post("register", creds).status_code, 201)
        self.assertEqual(self.post("login", creds).status_code, 403)
        self.assertEqual(self.post("verify-email", self.link()).status_code, 200)
        self.assertTrue(self.post("login", creds).cookies["refresh_token"]["httponly"])
        self.assertEqual(self.post("token/refresh").status_code, 403)
        self.assertEqual(self.post("token/refresh", **AJAX).status_code, 200)
        self.post("password-reset", {"email": creds["email"]})
        data = {**self.link(), "password": "An0ther-pass-456"}
        self.assertEqual(self.post("password-reset/confirm", data).status_code, 204)
        self.assertEqual(self.post("password-reset/confirm", data).status_code, 400)
        self.assertEqual(self.post("token/refresh", **AJAX).status_code, 403)

    def test_logout(self):
        CustomUser.objects.create_user("b@example.com", PASSWORD, email_verified=True)
        token = self.post("login", {"email": "b@example.com", "password": PASSWORD}).cookies["refresh_token"].value
        self.assertEqual(self.post("logout", **AJAX).status_code, 204)
        self.client.cookies["refresh_token"] = token
        self.assertEqual(self.post("token/refresh", **AJAX).status_code, 403)

    def test_addresses_are_private_with_one_default(self):
        a, b = (CustomUser.objects.create_user(f"{n}@example.com", PASSWORD) for n in "ab")
        self.client.force_authenticate(a)
        data = {"full_name": "A", "phone": "1", "line1": "Street", "city": "City",
                "country": "Country", "is_default_shipping": True}
        for _ in range(2):
            self.assertEqual(self.client.post("/api/addresses/", data).status_code, 201)
        self.assertEqual(a.addresses.filter(is_default_shipping=True).count(), 1)
        pk = a.addresses.first().pk
        self.client.force_authenticate(b)
        self.assertEqual(self.client.get(f"/api/addresses/{pk}/").status_code, 404)
