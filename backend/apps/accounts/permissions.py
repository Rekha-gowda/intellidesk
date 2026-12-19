from rest_framework.permissions import BasePermission


class IsAdminRole(BasePermission):
    message = "Super Administrator privileges are required."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_admin_role)


class IsManagerOrAbove(BasePermission):
    message = "Manager or Administrator privileges are required."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_manager_or_above)


class IsSupportOrAbove(BasePermission):
    message = "IT Support, Manager, or Administrator privileges are required."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_staff_support)
