from django.db import models


class Payment(models.Model):
    order = models.OneToOneField("orders.Order", models.CASCADE, related_name="payment")
    method = models.CharField(max_length=20, default="cod")
    status = models.CharField(max_length=10, default="pending")  # pending, paid, cancelled
    provider_id = models.CharField(max_length=255, blank=True, db_index=True)
    checkout_url = models.TextField(blank=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)
