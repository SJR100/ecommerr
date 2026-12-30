from django.conf import settings
from django.db import transaction
from django.forms.models import model_to_dict
from rest_framework import filters, permissions, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from accounts.models import Address
from payments import stripe_gateway
from .models import Order, OrderItem
from .services import place_order, set_status


class ItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        exclude = ["order"]


class OrderSerializer(serializers.ModelSerializer):
    items = ItemSerializer(many=True, read_only=True)
    payment_method = serializers.CharField(source="payment.method", read_only=True)
    payment_status = serializers.CharField(source="payment.status", read_only=True)
    checkout_url = serializers.CharField(source="payment.checkout_url", read_only=True)
    customer = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = Order
        exclude = ["user"]


class CheckoutSerializer(serializers.Serializer):
    shipping_address = serializers.IntegerField()
    billing_address = serializers.IntegerField(required=False)
    coupon = serializers.CharField(required=False, allow_blank=True, default="")
    delivery = serializers.CharField(default="standard")
    payment_method = serializers.ChoiceField(choices=["cod", "stripe"], default="cod")


class OrderViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["status", "payment__status"]
    search_fields = ["=id", "user__email"]

    def get_queryset(self):
        qs = Order.objects.select_related("user", "payment").prefetch_related("items")
        return qs if self.request.user.is_staff else qs.filter(user=self.request.user)

    def _address(self, pk):
        a = Address.objects.filter(pk=pk, user=self.request.user).first()
        if not a:
            raise serializers.ValidationError({"address": "Address not found."})
        return model_to_dict(a, exclude=["id", "user", "is_default_shipping", "is_default_billing"])

    @action(detail=False, methods=["post"])
    def create_order(self, request):
        s = CheckoutSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        shipping = self._address(d["shipping_address"])
        billing = self._address(d["billing_address"]) if "billing_address" in d else shipping
        online = d["payment_method"] == "stripe"
        if online and not settings.STRIPE_SECRET_KEY:
            raise serializers.ValidationError({"payment_method": "Online payment is not configured."})
        with transaction.atomic():  # a gateway failure restores the cart and stock
            order = place_order(request.user, shipping, billing, d["coupon"], d["delivery"])
            if online:
                stripe_gateway.start(order)
        order = self.get_queryset().get(pk=order.pk)
        return Response(self.get_serializer(order).data, status=201)

    def _change(self, status):
        order = self.get_object()
        if status == "cancelled" and order.status in ("pending", "confirmed", "processing"):
            stripe_gateway.expire(order)
        set_status(order.pk, status, self.request.user.is_staff)
        return Response(self.get_serializer(self.get_queryset().get(pk=order.pk)).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        return self._change("cancelled")

    @action(detail=True, methods=["post"], url_path="set-status", permission_classes=[permissions.IsAdminUser])
    def change_status(self, request, pk=None):
        return self._change(str(request.data.get("status", "")))
