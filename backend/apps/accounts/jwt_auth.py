import jwt
from django.conf import settings
from django.utils import timezone
from rest_framework import authentication, exceptions
from .models import User


def _cfg():
    return settings.JWT_SETTINGS


def generate_token_pair(user: User) -> dict:
    cfg = _cfg()
    now = timezone.now()

    access_exp = now + cfg["ACCESS_TOKEN_LIFETIME"]
    refresh_exp = now + cfg["REFRESH_TOKEN_LIFETIME"]

    base = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role,
        "tv": user.token_version,
        "iss": cfg["ISSUER"],
        "iat": int(now.timestamp()),
    }

    access_payload = {**base, "type": "access", "exp": int(access_exp.timestamp())}
    refresh_payload = {**base, "type": "refresh", "exp": int(refresh_exp.timestamp())}

    access_token = jwt.encode(access_payload, cfg["SIGNING_KEY"], algorithm=cfg["ALGORITHM"])
    refresh_token = jwt.encode(refresh_payload, cfg["SIGNING_KEY"], algorithm=cfg["ALGORITHM"])

    if isinstance(access_token, bytes):
        access_token = access_token.decode("utf-8")
    if isinstance(refresh_token, bytes):
        refresh_token = refresh_token.decode("utf-8")

    return {
        "access": access_token,
        "refresh": refresh_token,
        "expires_at": access_exp.isoformat(),
    }


def decode_token(token: str, expected_type: str = "access") -> dict:
    cfg = _cfg()
    try:
        payload = jwt.decode(
            token,
            cfg["SIGNING_KEY"],
            algorithms=[cfg["ALGORITHM"]],
            issuer=cfg["ISSUER"],
        )
    except jwt.ExpiredSignatureError:
        raise exceptions.AuthenticationFailed("Token has expired.")
    except jwt.InvalidTokenError:
        raise exceptions.AuthenticationFailed("Invalid authentication token.")

    if payload.get("type") != expected_type:
        raise exceptions.AuthenticationFailed(f"Expected {expected_type} token.")
    return payload


def get_user_from_token(token: str, expected_type: str = "access") -> User:
    payload = decode_token(token, expected_type=expected_type)
    user_id = payload.get("sub")
    if not user_id:
        raise exceptions.AuthenticationFailed("Token missing subject claim.")
    try:
        user = User.objects.select_related("department").get(pk=int(user_id))
    except (User.DoesNotExist, ValueError):
        raise exceptions.AuthenticationFailed("User not found.")

    if not user.is_active:
        raise exceptions.AuthenticationFailed("User account is disabled.")
    if payload.get("tv") != user.token_version:
        raise exceptions.AuthenticationFailed("Token has been revoked.")
    return user


class JWTAuthentication(authentication.BaseAuthentication):
    keyword = "Bearer"

    def authenticate(self, request):
        auth_header = authentication.get_authorization_header(request).decode("utf-8")
        if not auth_header:
            return None
        parts = auth_header.split()
        if len(parts) != 2 or parts[0].lower() != self.keyword.lower():
            return None
        user = get_user_from_token(parts[1], expected_type="access")
        return (user, parts[1])

    def authenticate_header(self, request):
        return self.keyword
