from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .jwt_auth import generate_token_pair, get_user_from_token
from .models import AuditLog, Department, Notification, PasswordResetToken, SystemSetting, User
from .permissions import IsAdminRole, IsManagerOrAbove, IsSupportOrAbove
from .serializers import (
    AdminUserCreateSerializer,
    AuditLogSerializer,
    DepartmentSerializer,
    LoginSerializer,
    NotificationSerializer,
    RegisterSerializer,
    SystemSettingSerializer,
    UserSerializer,
)


def _user_with_metrics(qs):
    return qs.select_related("department").annotate(
        active_ticket_count=Count(
            "assigned_tickets",
            filter=Q(assigned_tickets__status__in=["open", "in_progress", "pending"]),
            distinct=True,
        ),
        resolved_ticket_count=Count(
            "assigned_tickets",
            filter=Q(assigned_tickets__status__in=["resolved", "closed"]),
            distinct=True,
        ),
    )


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        tokens = generate_token_pair(user)
        AuditLog.record(
            actor=user,
            action="USER_REGISTERED",
            entity_type="User",
            entity_id=user.id,
            summary=f"New employee account registered: {user.email}",
            request=request,
        )
        Notification.objects.create(
            recipient=user,
            title="Welcome to IntelliDesk!",
            message="Your enterprise support portal is ready. Submit a ticket anytime and our AI will triage it instantly.",
            level=Notification.Level.SUCCESS,
            category="system",
            link="/tickets",
        )
        return Response({"user": UserSerializer(user).data, "tokens": tokens}, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        data = request.data.copy()
        # Accept either 'identifier' or 'email' or 'username' for smooth API UX
        if "identifier" not in data:
            data["identifier"] = data.get("email") or data.get("username") or ""
        serializer = LoginSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        user.last_login = timezone.now()
        user.save(update_fields=["last_login"])
        tokens = generate_token_pair(user)
        AuditLog.record(
            actor=user,
            action="USER_LOGIN",
            entity_type="User",
            entity_id=user.id,
            summary=f"{user.full_name} ({user.role}) signed in via JWT.",
            request=request,
        )
        return Response({"user": UserSerializer(user).data, "tokens": tokens})


class RefreshTokenView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if not refresh_token:
            return Response({"detail": "Refresh token is required."}, status=status.HTTP_400_BAD_REQUEST)
        user = get_user_from_token(refresh_token, expected_type="refresh")
        tokens = generate_token_pair(user)
        return Response({"tokens": tokens, "user": UserSerializer(user).data})


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        # Rotate token version to invalidate existing tokens server-side
        if request.data.get("revoke_all", False):
            request.user.token_version += 1
            request.user.save(update_fields=["token_version"])
        AuditLog.record(
            actor=request.user,
            action="USER_LOGOUT",
            entity_type="User",
            entity_id=request.user.id,
            summary=f"{request.user.full_name} signed out.",
            request=request,
        )
        return Response({"detail": "Successfully signed out."})


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = (request.data.get("email") or "").strip().lower()
        if not email:
            return Response({"detail": "Please provide an email address."}, status=status.HTTP_400_BAD_REQUEST)
        user = User.objects.filter(email__iexact=email).first()
        response_data = {
            "detail": "If an account exists with that email, a password recovery token has been generated.",
        }
        if user:
            reset_obj = PasswordResetToken.create_for_user(user)
            # In production this token is emailed via Celery worker; exposed here for demo verification
            response_data["demo_reset_token"] = reset_obj.token
            response_data["expires_at"] = reset_obj.expires_at.isoformat()
            AuditLog.record(
                actor=user,
                action="PASSWORD_RESET_REQUESTED",
                entity_type="User",
                entity_id=user.id,
                summary=f"Password reset token issued for {user.email}.",
                request=request,
            )
        return Response(response_data)


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        token_value = (request.data.get("token") or "").strip()
        new_password = request.data.get("new_password") or ""
        if len(new_password) < 6:
            return Response(
                {"detail": "New password must be at least 6 characters."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        reset_obj = PasswordResetToken.objects.select_related("user").filter(token=token_value).first()
        if not reset_obj or not reset_obj.is_valid:
            return Response(
                {"detail": "Reset token is invalid or expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user = reset_obj.user
        user.set_password(new_password)
        user.token_version += 1
        user.save(update_fields=["password", "token_version"])
        reset_obj.used = True
        reset_obj.save(update_fields=["used"])
        AuditLog.record(
            actor=user,
            action="PASSWORD_RESET_COMPLETED",
            entity_type="User",
            entity_id=user.id,
            summary=f"Password reset completed for {user.email}. Previous JWTs revoked.",
            request=request,
        )
        return Response({"detail": "Password has been updated. You can now sign in."})


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = _user_with_metrics(User.objects.filter(pk=request.user.pk)).first()
        return Response(UserSerializer(user).data)

    def patch(self, request):
        allowed_fields = {"first_name", "last_name", "phone", "location", "availability", "job_title", "skills"}
        data = {k: v for k, v in request.data.items() if k in allowed_fields}
        serializer = UserSerializer(request.user, data=data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserSerializer(request.user).data)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        current_password = request.data.get("current_password") or ""
        new_password = request.data.get("new_password") or ""
        if not request.user.check_password(current_password):
            return Response({"detail": "Current password is incorrect."}, status=status.HTTP_400_BAD_REQUEST)
        if len(new_password) < 6:
            return Response({"detail": "New password must be at least 6 characters."}, status=status.HTTP_400_BAD_REQUEST)
        request.user.set_password(new_password)
        request.user.token_version += 1
        request.user.save(update_fields=["password", "token_version"])
        tokens = generate_token_pair(request.user)
        AuditLog.record(
            actor=request.user,
            action="PASSWORD_CHANGED",
            entity_type="User",
            entity_id=request.user.id,
            summary=f"{request.user.full_name} changed their password and rotated JWT keys.",
            request=request,
        )
        return Response({"detail": "Password updated successfully.", "tokens": tokens})


class DepartmentListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAdminRole()]

    def get(self, request):
        qs = Department.objects.annotate(
            member_count=Count("members", distinct=True),
            support_count=Count(
                "members",
                filter=Q(members__role__in=["it_support", "manager", "admin"]),
                distinct=True,
            ),
            open_ticket_count=Count(
                "tickets",
                filter=Q(tickets__status__in=["open", "in_progress", "pending"]),
                distinct=True,
            ),
        )
        return Response(DepartmentSerializer(qs, many=True).data)

    def post(self, request):
        serializer = DepartmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dept = serializer.save()
        AuditLog.record(
            actor=request.user,
            action="DEPARTMENT_CREATED",
            entity_type="Department",
            entity_id=dept.id,
            summary=f"Created department {dept.name} ({dept.code}).",
            request=request,
        )
        return Response(DepartmentSerializer(dept).data, status=status.HTTP_201_CREATED)


class DepartmentDetailView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, pk):
        dept = Department.objects.filter(pk=pk).first()
        if not dept:
            return Response({"detail": "Department not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = DepartmentSerializer(dept, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        dept = Department.objects.filter(pk=pk).first()
        if not dept:
            return Response({"detail": "Department not found."}, status=status.HTTP_404_NOT_FOUND)
        name = dept.name
        dept.delete()
        AuditLog.record(
            actor=request.user,
            action="DEPARTMENT_DELETED",
            entity_type="Department",
            entity_id=pk,
            summary=f"Deleted department {name}.",
            request=request,
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class TeamAgentsView(APIView):
    permission_classes = [IsSupportOrAbove]

    def get(self, request):
        role_filter = request.query_params.get("role")
        dept_filter = request.query_params.get("department")
        qs = _user_with_metrics(
            User.objects.filter(role__in=["it_support", "manager", "admin"], is_active=True)
        )
        if role_filter:
            qs = qs.filter(role=role_filter)
        if dept_filter:
            qs = qs.filter(department_id=dept_filter)
        return Response(UserSerializer(qs, many=True).data)


class UserListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [IsSupportOrAbove()]
        return [IsAdminRole()]

    def get(self, request):
        qs = _user_with_metrics(User.objects.all())
        role = request.query_params.get("role")
        dept = request.query_params.get("department")
        search = request.query_params.get("search")
        if role:
            qs = qs.filter(role=role)
        if dept:
            qs = qs.filter(department_id=dept)
        if search:
            qs = qs.filter(
                Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(email__icontains=search)
                | Q(username__icontains=search)
                | Q(employee_id__icontains=search)
            )
        return Response(UserSerializer(qs, many=True).data)

    def post(self, request):
        serializer = AdminUserCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        AuditLog.record(
            actor=request.user,
            action="USER_CREATED",
            entity_type="User",
            entity_id=user.id,
            summary=f"Admin created {user.role} user {user.full_name} ({user.email}).",
            request=request,
        )
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class UserDetailView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request, pk):
        user = _user_with_metrics(User.objects.filter(pk=pk)).first()
        if not user:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(UserSerializer(user).data)

    def patch(self, request, pk):
        user = User.objects.filter(pk=pk).first()
        if not user:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)
        old_role = user.role
        serializer = UserSerializer(user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        if "password" in request.data and request.data["password"]:
            user.set_password(request.data["password"])
            user.token_version += 1
            user.save(update_fields=["password", "token_version"])
        AuditLog.record(
            actor=request.user,
            action="USER_UPDATED",
            entity_type="User",
            entity_id=user.id,
            summary=f"Updated user {user.full_name} (role: {old_role} → {user.role}).",
            request=request,
        )
        return Response(UserSerializer(_user_with_metrics(User.objects.filter(pk=pk)).first()).data)

    def delete(self, request, pk):
        if request.user.pk == int(pk):
            return Response({"detail": "You cannot delete your own account."}, status=status.HTTP_400_BAD_REQUEST)
        user = User.objects.filter(pk=pk).first()
        if not user:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)
        name = user.full_name
        user.delete()
        AuditLog.record(
            actor=request.user,
            action="USER_DELETED",
            entity_type="User",
            entity_id=pk,
            summary=f"Deleted user {name}.",
            request=request,
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class NotificationListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Notification.objects.filter(recipient=request.user)[:30]
        unread = Notification.objects.filter(recipient=request.user, is_read=False).count()
        return Response({"unread_count": unread, "items": NotificationSerializer(qs, many=True).data})


class NotificationReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk=None):
        if pk is not None:
            Notification.objects.filter(recipient=request.user, pk=pk).update(is_read=True)
        else:
            Notification.objects.filter(recipient=request.user, is_read=False).update(is_read=True)
        return Response({"detail": "Marked as read."})


class AuditLogListView(APIView):
    permission_classes = [IsManagerOrAbove]

    def get(self, request):
        limit = min(int(request.query_params.get("limit", 80)), 250)
        action = request.query_params.get("action")
        qs = AuditLog.objects.select_related("actor")
        if action:
            qs = qs.filter(action__icontains=action)
        return Response(AuditLogSerializer(qs[:limit], many=True).data)


class SystemSettingListView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        return Response(SystemSettingSerializer(SystemSetting.objects.all(), many=True).data)

    def put(self, request):
        key = request.data.get("key")
        value = request.data.get("value", {})
        description = request.data.get("description", "")
        if not key:
            return Response({"detail": "Setting key is required."}, status=status.HTTP_400_BAD_REQUEST)
        setting, _ = SystemSetting.objects.update_or_create(
            key=key, defaults={"value": value, "description": description}
        )
        AuditLog.record(
            actor=request.user,
            action="SETTING_UPDATED",
            entity_type="SystemSetting",
            entity_id=setting.id,
            summary=f"Updated system setting '{key}'.",
            request=request,
        )
        return Response(SystemSettingSerializer(setting).data)
