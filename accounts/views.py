from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import PasswordResetTokenGenerator, default_token_generator
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.db import transaction
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import generics, permissions, serializers, viewsets
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer, TokenRefreshSerializer
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken
from .models import Address, CustomUser
from .serializers import AddressSerializer, RegisterSerializer, UserSerializer

COOKIE, COOKIE_PATH = "refresh_token", "/api/auth/"


class VerifyTokenGenerator(PasswordResetTokenGenerator):
    key_salt = "accounts.verify-email"

    def _make_hash_value(self, user, timestamp):
        return f"{user.pk}{user.email}{user.email_verified}{timestamp}"


verify_tokens = VerifyTokenGenerator()


def send_link(user, path, generator, subject):
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    url = f"{settings.FRONTEND_URL}/{path}?uid={uid}&token={generator.make_token(user)}"
    send_mail(subject, f"{subject}:\n{url}", None, [user.email], fail_silently=True)


def user_from_link(data, generator):
    try:
        user = CustomUser.objects.get(pk=urlsafe_base64_decode(data.get("uid", "")).decode(), is_active=True)
    except (ValueError, OverflowError, CustomUser.DoesNotExist):
        user = None
    if not user or not generator.check_token(user, data.get("token", "")):
        raise serializers.ValidationError("This link is invalid or has expired.")
    return user


def set_cookie(response, token):
    response.set_cookie(
        COOKIE, token, max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
        path=COOKIE_PATH, httponly=True, secure=not settings.DEBUG, samesite="Lax",
    )
    return response


def require_ajax(request):
    # A custom header forces a CORS preflight, which blocks forged cross-origin posts.
    if request.headers.get("X-Requested-With") != "XMLHttpRequest":
        raise PermissionDenied("Missing X-Requested-With header.")


class Public(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]


class Limited(Public):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class Register(Limited):
    def post(self, request):
        s = RegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = s.save()
        send_link(user, "verify-email", verify_tokens, "Verify your email")
        return Response(s.data, status=201)


class VerifyEmail(Limited):
    def post(self, request):
        user = user_from_link(request.data, verify_tokens)
        user.email_verified = True
        user.save(update_fields=["email_verified"])
        return Response({"detail": "Email verified."})


class EmailRequest(Limited):
    """Same answer whether or not the account exists."""

    def post(self, request):
        field = serializers.EmailField()
        email = field.run_validation(request.data.get("email", ""))
        user = CustomUser.objects.filter(email__iexact=email, is_active=True).first()
        if user:
            self.send(user)
        return Response({"detail": "If the account exists, an email has been sent."})


class ResendVerification(EmailRequest):
    def send(self, user):
        if not user.email_verified:
            send_link(user, "verify-email", verify_tokens, "Verify your email")


class PasswordReset(EmailRequest):
    def send(self, user):
        send_link(user, "reset-password", default_token_generator, "Reset your password")


def change_password(user, password):
    try:
        validate_password(password, user)
    except ValidationError as e:
        raise serializers.ValidationError({"password": e.messages})
    with transaction.atomic():
        user.set_password(password)
        user.save(update_fields=["password"])
        for token in OutstandingToken.objects.filter(user=user):
            BlacklistedToken.objects.get_or_create(token=token)


class PasswordResetConfirm(Limited):
    def post(self, request):
        user = user_from_link(request.data, default_token_generator)
        change_password(user, request.data.get("password", ""))
        return Response(status=204)


class PasswordChange(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        if not request.user.check_password(request.data.get("old_password", "")):
            raise serializers.ValidationError({"old_password": "Incorrect password."})
        change_password(request.user, request.data.get("password", ""))
        response = Response(status=204)
        response.delete_cookie(COOKIE, path=COOKIE_PATH)
        return response


class Login(Limited):
    def post(self, request):
        s = TokenObtainPairSerializer(data=request.data)
        try:
            s.is_valid(raise_exception=True)
        except TokenError:
            raise AuthenticationFailed()
        if not s.user.email_verified:
            raise PermissionDenied("Verify your email before signing in.")
        response = Response({"access": s.validated_data["access"], "user": UserSerializer(s.user).data})
        return set_cookie(response, s.validated_data["refresh"])


class Refresh(Public):
    def post(self, request):
        require_ajax(request)
        s = TokenRefreshSerializer(data={"refresh": request.COOKIES.get(COOKIE, "")})
        try:
            s.is_valid(raise_exception=True)
        except (TokenError, serializers.ValidationError, CustomUser.DoesNotExist):
            raise PermissionDenied("Session expired. Please sign in again.")
        return set_cookie(Response({"access": s.validated_data["access"]}), s.validated_data["refresh"])


class Logout(Public):
    def post(self, request):
        require_ajax(request)
        try:
            RefreshToken(request.COOKIES.get(COOKIE, "")).blacklist()
        except TokenError:
            pass
        response = Response(status=204)
        response.delete_cookie(COOKIE, path=COOKIE_PATH)
        return response


class Me(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user


class AddressViewSet(viewsets.ModelViewSet):
    serializer_class = AddressSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Address.objects.filter(user=self.request.user).order_by("-id")

    @transaction.atomic
    def perform_create(self, serializer):
        self._save(serializer)

    @transaction.atomic
    def perform_update(self, serializer):
        self._save(serializer)

    def _save(self, serializer):
        for flag in ("is_default_shipping", "is_default_billing"):
            if serializer.validated_data.get(flag):
                self.get_queryset().update(**{flag: False})
        serializer.save(user=self.request.user)
