from rest_framework import generics, permissions, serializers
from rest_framework.response import Response
from accounts.views import Limited
from .models import NewsletterSubscriber, Notification


class NoteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        exclude = ["user"]


class SubscriberSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsletterSubscriber
        fields = ["id", "email", "created_at"]


class Notes(generics.ListAPIView):
    serializer_class = NoteSerializer

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)


class MarkRead(generics.GenericAPIView):
    def post(self, request, pk):
        Notification.objects.filter(pk=pk, user=request.user).update(is_read=True)
        return Response(status=204)


class Subscribe(Limited):
    def post(self, request):
        email = serializers.EmailField().run_validation(request.data.get("email", "")).lower()
        NewsletterSubscriber.objects.get_or_create(email=email)
        return Response({"detail": "Subscribed."})


class Subscribers(generics.ListAPIView):
    queryset = NewsletterSubscriber.objects.all()
    serializer_class = SubscriberSerializer
    permission_classes = [permissions.IsAdminUser]
