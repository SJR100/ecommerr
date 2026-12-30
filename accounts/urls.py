from django.urls import path
from . import views

urlpatterns = [path(f"{route}/", view.as_view()) for route, view in [
    ("register", views.Register), ("verify-email", views.VerifyEmail),
    ("resend-verification", views.ResendVerification), ("login", views.Login),
    ("token/refresh", views.Refresh), ("logout", views.Logout), ("me", views.Me),
    ("password-change", views.PasswordChange), ("password-reset", views.PasswordReset),
    ("password-reset/confirm", views.PasswordResetConfirm),
]]
