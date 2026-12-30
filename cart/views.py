from django.conf import settings
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView
from orders.services import quote
from products.models import ProductVariant
from .models import Cart, CartItem


class Quantity(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1, max_value=99, default=1)


def number(data, key):
    return serializers.IntegerField(min_value=1).run_validation(data.get(key))


def cart_response(request):
    cart, _ = Cart.objects.get_or_create(user=request.user)
    items = list(cart.items.select_related("variant__product"))
    totals, _ = quote(request.user, items, request.query_params.get("coupon", ""),
                      request.query_params.get("delivery", "standard"))
    rows = [{"id": i.id, "variant": i.variant_id, "product": i.variant.product_id,
             "name": i.variant.product.name, "size": i.variant.size, "color": i.variant.color,
             "unit_price": str(i.variant.product.final_price), "quantity": i.quantity,
             "stock": i.variant.stock} for i in items]
    return Response({"items": rows, "count": sum(i.quantity for i in items), "currency": settings.CURRENCY,
                     **{k: str(v) for k, v in totals.items()}})


def save_item(request, item, quantity):
    if quantity > item.variant.stock:
        raise serializers.ValidationError({"quantity": f"Only {item.variant.stock} in stock."})
    item.quantity = quantity
    item.save()
    return cart_response(request)


def quantity_from(request):
    s = Quantity(data=request.data)
    s.is_valid(raise_exception=True)
    return s.validated_data["quantity"]


class CartView(APIView):
    def get(self, request):
        return cart_response(request)


class Add(APIView):
    def post(self, request):
        variant = get_object_or_404(ProductVariant, pk=number(request.data, "variant"), product__is_published=True)
        cart, _ = Cart.objects.get_or_create(user=request.user)
        item = cart.items.filter(variant=variant).first() or CartItem(cart=cart, variant=variant, quantity=0)
        return save_item(request, item, item.quantity + quantity_from(request))


class Update(APIView):
    def patch(self, request):
        item = get_object_or_404(CartItem, pk=number(request.data, "item"), cart__user=request.user)
        return save_item(request, item, quantity_from(request))


class Remove(APIView):
    def delete(self, request, pk):
        get_object_or_404(CartItem, pk=pk, cart__user=request.user).delete()
        return cart_response(request)
