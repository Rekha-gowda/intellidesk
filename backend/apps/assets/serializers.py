from rest_framework import serializers
from .models import Asset, AssetMaintenanceLog


class AssetMaintenanceLogSerializer(serializers.ModelSerializer):
    performed_by_name = serializers.CharField(source="performed_by.full_name", read_only=True, default="System")

    class Meta:
        model = AssetMaintenanceLog
        fields = ["id", "asset", "performed_by", "performed_by_name", "title", "description", "cost", "performed_at", "created_at"]
        read_only_fields = ["id", "asset", "performed_by", "created_at"]


class AssetSerializer(serializers.ModelSerializer):
    assigned_to_name = serializers.CharField(source="assigned_to.full_name", read_only=True, default=None)
    assigned_to_email = serializers.CharField(source="assigned_to.email", read_only=True, default=None)
    department_name = serializers.CharField(source="department.name", read_only=True, default=None)
    warranty_status = serializers.ReadOnlyField()
    warranty_days_left = serializers.ReadOnlyField()
    linked_ticket_count = serializers.IntegerField(read_only=True, default=0)
    maintenance_logs = AssetMaintenanceLogSerializer(many=True, read_only=True)

    class Meta:
        model = Asset
        fields = [
            "id",
            "asset_tag",
            "name",
            "asset_type",
            "brand",
            "model_name",
            "serial_number",
            "status",
            "assigned_to",
            "assigned_to_name",
            "assigned_to_email",
            "department",
            "department_name",
            "location",
            "purchase_date",
            "purchase_cost",
            "warranty_expiry",
            "warranty_status",
            "warranty_days_left",
            "specs",
            "license_seats_total",
            "license_seats_used",
            "notes",
            "linked_ticket_count",
            "maintenance_logs",
            "created_at",
            "updated_at",
        ]
