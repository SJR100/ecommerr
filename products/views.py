import django_filters as df
from django.db.models import Exists, OuterRef
from rest_framework import filters, serializers
from rest_framework.decorators import action
from rest_framework.response import Response
from categories.views import AdminWriteViewSet
from .models import Brand, Product, ProductImage, ProductVariant


class BrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = ["id", "name"]


class ImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ["id", "image", "alt"]


class VariantSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductVariant
        fields = ["id", "sku", "size", "color", "stock"]


class ProductSerializer(serializers.ModelSerializer):
    images = ImageSerializer(many=True, read_only=True)
    variants = VariantSerializer(many=True, read_only=True)
    in_stock = serializers.SerializerMethodField()
    brand_name = serializers.CharField(source="brand.name", read_only=True)

    class Meta:
        model = Product
        fields = "__all__"

    def get_in_stock(self, obj):
        return any(v.stock > 0 for v in obj.variants.all())


class ProductFilter(df.FilterSet):
    min_price = df.NumberFilter("final_price", "gte")
    max_price = df.NumberFilter("final_price", "lte")
    min_rating = df.NumberFilter("rating_avg", "gte")
    in_stock = df.BooleanFilter(method="stock_filter")
    on_sale = df.BooleanFilter(method="sale_filter")

    class Meta:
        model = Product
        fields = ["category", "brand"]

    def stock_filter(self, qs, name, value):
        stocked = Exists(ProductVariant.objects.filter(product=OuterRef("pk"), stock__gt=0))
        return qs.filter(stocked if value else ~stocked)

    def sale_filter(self, qs, name, value):
        return qs.filter(discount_percent__gt=0) if value else qs.filter(discount_percent=0)


class BrandViewSet(AdminWriteViewSet):
    queryset = Brand.objects.all()
    serializer_class = BrandSerializer


class ProductViewSet(AdminWriteViewSet):
    queryset = Product.objects.all()
    serializer_class = ProductSerializer
    filterset_class = ProductFilter
    filter_backends = [df.rest_framework.DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "description", "brand__name"]
    ordering_fields = ["final_price", "sold_count", "created_at", "rating_avg"]

    def get_queryset(self):
        qs = Product.objects.select_related("brand").prefetch_related("images", "variants")
        return qs if self.request.user.is_staff else qs.filter(is_published=True)

    def _add(self, serializer_class):
        product = self.get_object()
        s = serializer_class(data=self.request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        if serializer_class is VariantSerializer and product.variants.filter(
                size=d.get("size", ""), color=d.get("color", "")).exists():
            raise serializers.ValidationError("This size and color already exists.")
        s.save(product=product)
        return Response(s.data, status=201)

    @action(detail=True, methods=["post"])
    def images(self, request, pk=None):
        return self._add(ImageSerializer)

    @action(detail=True, methods=["post"])
    def variants(self, request, pk=None):
        return self._add(VariantSerializer)
