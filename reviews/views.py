from django.db.models import Avg, Q
from rest_framework import permissions, serializers, viewsets
from orders.models import OrderItem
from products.models import Product
from .models import Review


def update_rating(product_id):
    avg = Review.objects.filter(product_id=product_id, is_approved=True).aggregate(a=Avg("rating"))["a"]
    Product.objects.filter(pk=product_id).update(rating_avg=round(avg or 0, 2))


class ReviewSerializer(serializers.ModelSerializer):
    author = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = Review
        fields = ["id", "product", "rating", "comment", "author", "is_approved", "created_at"]
        read_only_fields = ["is_approved"]

    def validate_product(self, product):
        user = self.context["request"].user
        if self.instance:
            if product != self.instance.product:
                raise serializers.ValidationError("Cannot move a review.")
            return product
        if not OrderItem.objects.filter(order__user=user, order__status="delivered", variant__product=product).exists():
            raise serializers.ValidationError("Only delivered purchases can be reviewed.")
        if Review.objects.filter(user=user, product=product).exists():
            raise serializers.ValidationError("You already reviewed this product.")
        return product


class ReviewViewSet(viewsets.ModelViewSet):
    serializer_class = ReviewSerializer
    filterset_fields = ["product"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user, qs = self.request.user, Review.objects.select_related("user")
        if user.is_staff:
            return qs
        if self.request.method not in permissions.SAFE_METHODS:
            return qs.filter(user=user)
        mine = Q(user=user) if user.is_authenticated else Q(pk__in=[])
        return qs.filter(Q(is_approved=True) | mine)

    def perform_create(self, s):
        update_rating(s.save(user=self.request.user).product_id)

    def perform_update(self, s):
        # Staff moderate by sending is_approved.
        extra = {}
        if self.request.user.is_staff and "is_approved" in self.request.data:
            extra["is_approved"] = serializers.BooleanField().run_validation(self.request.data["is_approved"])
        update_rating(s.save(**extra).product_id)

    def perform_destroy(self, review):
        product_id = review.product_id
        review.delete()
        update_rating(product_id)
