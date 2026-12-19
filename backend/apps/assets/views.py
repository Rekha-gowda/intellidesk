from django.db.models import Count, Q, Sum
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import AuditLog
from apps.accounts.permissions import IsAdminRole, IsSupportOrAbove
from .models import Asset, AssetMaintenanceLog
from .serializers import AssetMaintenanceLogSerializer, AssetSerializer


class AssetListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [IsAuthenticated()]
        return [IsSupportOrAbove()]

    def get(self, request):
        qs = (
            Asset.objects.select_related("assigned_to", "department")
            .prefetch_related("maintenance_logs__performed_by")
            .annotate(linked_ticket_count=Count("tickets", distinct=True))
        )
        # Employees strictly see only their assigned assets (or licenses)
        if not request.user.is_staff_support:
            qs = qs.filter(Q(assigned_to=request.user))

        asset_type = request.query_params.get("asset_type")
        asset_status = request.query_params.get("status")
        warranty = request.query_params.get("warranty")
        search = request.query_params.get("search")

        if asset_type:
            qs = qs.filter(asset_type=asset_type)
        if asset_status:
            qs = qs.filter(status=asset_status)
        if search:
            qs = qs.filter(
                Q(asset_tag__icontains=search)
                | Q(name__icontains=search)
                | Q(brand__icontains=search)
                | Q(serial_number__icontains=search)
                | Q(assigned_to__first_name__icontains=search)
                | Q(assigned_to__last_name__icontains=search)
            )
        today = timezone.now().date()
        if warranty == "expired":
            qs = qs.filter(warranty_expiry__lt=today)
        elif warranty == "expiring_soon":
            qs = qs.filter(warranty_expiry__gte=today, warranty_expiry__lte=today + timezone.timedelta(days=60))

        return Response(AssetSerializer(qs, many=True).data)

    def post(self, request):
        if not (request.user.is_admin_role or request.user.is_manager_or_above):
            return Response({"detail": "Only Managers or Admins can register new assets."}, status=status.HTTP_403_FORBIDDEN)
        data = request.data.copy()
        if data.get("assigned_to") and data.get("status", "available") == "available":
            data["status"] = "assigned"
        serializer = AssetSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        asset = serializer.save()
        AuditLog.record(
            actor=request.user,
            action="ASSET_CREATED",
            entity_type="Asset",
            entity_id=asset.id,
            summary=f"Registered asset {asset.asset_tag} ({asset.name}).",
            request=request,
        )
        return Response(AssetSerializer(asset).data, status=status.HTTP_201_CREATED)


class AssetDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        asset = (
            Asset.objects.select_related("assigned_to", "department")
            .prefetch_related("maintenance_logs__performed_by")
            .annotate(linked_ticket_count=Count("tickets", distinct=True))
            .filter(pk=pk)
            .first()
        )
        if not asset:
            return Response({"detail": "Asset not found."}, status=status.HTTP_404_NOT_FOUND)
        if not request.user.is_staff_support and asset.assigned_to_id != request.user.id:
            return Response({"detail": "Forbidden."}, status=status.HTTP_403_FORBIDDEN)
        return Response(AssetSerializer(asset).data)

    def patch(self, request, pk):
        if not request.user.is_staff_support:
            return Response({"detail": "Forbidden."}, status=status.HTTP_403_FORBIDDEN)
        asset = Asset.objects.filter(pk=pk).first()
        if not asset:
            return Response({"detail": "Asset not found."}, status=status.HTTP_404_NOT_FOUND)
        data = request.data.copy()
        if "assigned_to" in data:
            if data["assigned_to"] and asset.status == "available" and "status" not in data:
                data["status"] = "assigned"
            elif not data["assigned_to"] and asset.status == "assigned" and "status" not in data:
                data["status"] = "available"
        serializer = AssetSerializer(asset, data=data, partial=True)
        serializer.is_valid(raise_exception=True)
        asset = serializer.save()
        AuditLog.record(
            actor=request.user,
            action="ASSET_UPDATED",
            entity_type="Asset",
            entity_id=asset.id,
            summary=f"Updated asset {asset.asset_tag} (status: {asset.status}).",
            request=request,
        )
        return Response(AssetSerializer(asset).data)

    def delete(self, request, pk):
        if not request.user.is_admin_role:
            return Response({"detail": "Only Super Administrators can delete assets."}, status=status.HTTP_403_FORBIDDEN)
        asset = Asset.objects.filter(pk=pk).first()
        if not asset:
            return Response({"detail": "Asset not found."}, status=status.HTTP_404_NOT_FOUND)
        tag = asset.asset_tag
        asset.delete()
        AuditLog.record(
            actor=request.user,
            action="ASSET_DELETED",
            entity_type="Asset",
            entity_id=pk,
            summary=f"Deleted asset {tag}.",
            request=request,
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class AssetMaintenanceView(APIView):
    permission_classes = [IsSupportOrAbove]

    def post(self, request, pk):
        asset = Asset.objects.filter(pk=pk).first()
        if not asset:
            return Response({"detail": "Asset not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = AssetMaintenanceLogSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        log = serializer.save(asset=asset, performed_by=request.user)
        AuditLog.record(
            actor=request.user,
            action="ASSET_MAINTENANCE",
            entity_type="Asset",
            entity_id=asset.id,
            summary=f"Logged maintenance on {asset.asset_tag}: {log.title}.",
            request=request,
        )
        return Response(AssetMaintenanceLogSerializer(log).data, status=status.HTTP_201_CREATED)


class AssetSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        base_qs = Asset.objects.all() if request.user.is_staff_support else Asset.objects.filter(assigned_to=request.user)
        today = timezone.now().date()
        soon = today + timezone.timedelta(days=60)
        return Response({
            "total": base_qs.count(),
            "assigned": base_qs.filter(status="assigned").count(),
            "available": base_qs.filter(status="available").count(),
            "maintenance": base_qs.filter(status="maintenance").count(),
            "retired": base_qs.filter(status="retired").count(),
            "expiring_soon": base_qs.filter(warranty_expiry__gte=today, warranty_expiry__lte=soon).count(),
            "warranty_expired": base_qs.filter(warranty_expiry__lt=today).count(),
            "total_value": float(base_qs.aggregate(total=Sum("purchase_cost"))["total"] or 0),
        })
