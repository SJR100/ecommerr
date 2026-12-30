from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView
from products.models import Product
from products.views import ProductSerializer
from .models import Wishlist, WishlistItem


def listing(request):
    items = WishlistItem.objects.filter(wishlist__user=request.user, product__is_published=True)
    return Response([{"id": i.id, "product": ProductSerializer(i.product, context={"request": request}).data}
                     for i in items.select_related("product__brand").prefetch_related(
                         "product__images", "product__variants").order_by("-id")])


class WishlistView(APIView):
    def get(self, request):
        return listing(request)


class Add(APIView):
    def post(self, request):
        pk = serializers.IntegerField().run_validation(request.data.get("product"))
        product = get_object_or_404(Product, pk=pk, is_published=True)
        wishlist, _ = Wishlist.objects.get_or_create(user=request.user)
        wishlist.items.get_or_create(product=product)
        return listing(request)


class Remove(APIView):
    def delete(self, request, pk):
        get_object_or_404(WishlistItem, pk=pk, wishlist__user=request.user).delete()
        return listing(request)
