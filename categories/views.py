from django.db.models import ProtectedError
from rest_framework import permissions, serializers, viewsets
from .models import Category


class AdminWriteViewSet(viewsets.ModelViewSet):
    """Anyone can read; only staff can write."""

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.AllowAny()]
        return [permissions.IsAdminUser()]

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError:
            raise serializers.ValidationError("Cannot delete: products still use this.")


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "slug"]


class CategoryViewSet(AdminWriteViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
