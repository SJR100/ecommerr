from rest_framework import permissions, serializers, viewsets
from .models import Coupon


class CouponSerializer(serializers.ModelSerializer):
    class Meta:
        model = Coupon
        fields = "__all__"

    def validate(self, data):
        get = lambda k: data.get(k, getattr(self.instance, k, None))
        if get("kind") == "percent" and get("value") > 100:
            raise serializers.ValidationError({"value": "A percentage cannot exceed 100."})
        return data


class CouponViewSet(viewsets.ModelViewSet):
    queryset = Coupon.objects.all()
    serializer_class = CouponSerializer
    permission_classes = [permissions.IsAdminUser]
