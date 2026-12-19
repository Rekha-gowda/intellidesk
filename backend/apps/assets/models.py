from django.conf import settings
from django.db import models
from django.utils import timezone


class Asset(models.Model):
    class AssetType(models.TextChoices):
        LAPTOP = "laptop", "Laptop"
        DESKTOP = "desktop", "Desktop Computer"
        MONITOR = "monitor", "Monitor"
        PRINTER = "printer", "Printer"
        NETWORK = "network", "Network Hardware"
        LICENSE = "license", "Software License"
        MOBILE = "mobile", "Mobile Device"

    class Status(models.TextChoices):
        AVAILABLE = "available", "Available"
        ASSIGNED = "assigned", "Assigned"
        MAINTENANCE = "maintenance", "In Maintenance"
        RETIRED = "retired", "Retired"

    asset_tag = models.CharField(max_length=40, unique=True)
    name = models.CharField(max_length=160)
    asset_type = models.CharField(max_length=20, choices=AssetType.choices, default=AssetType.LAPTOP)
    brand = models.CharField(max_length=80, blank=True, default="")
    model_name = models.CharField(max_length=120, blank=True, default="")
    serial_number = models.CharField(max_length=120, blank=True, default="")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.AVAILABLE)
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assets",
    )
    department = models.ForeignKey(
        "accounts.Department",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assets",
    )
    location = models.CharField(max_length=120, blank=True, default="HQ - IT Vault")
    purchase_date = models.DateField(null=True, blank=True)
    purchase_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    warranty_expiry = models.DateField(null=True, blank=True)
    specs = models.CharField(max_length=255, blank=True, default="")
    license_seats_total = models.PositiveIntegerField(default=0)
    license_seats_used = models.PositiveIntegerField(default=0)
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    @property
    def warranty_status(self):
        if not self.warranty_expiry:
            return "unknown"
        today = timezone.now().date()
        delta = (self.warranty_expiry - today).days
        if delta < 0:
            return "expired"
        if delta <= 60:
            return "expiring_soon"
        return "active"

    @property
    def warranty_days_left(self):
        if not self.warranty_expiry:
            return None
        return (self.warranty_expiry - timezone.now().date()).days

    def __str__(self):
        return f"{self.asset_tag} - {self.name}"


def _today():
    return timezone.now().date()


class AssetMaintenanceLog(models.Model):
    asset = models.ForeignKey(Asset, on_delete=models.CASCADE, related_name="maintenance_logs")
    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    title = models.CharField(max_length=160)
    description = models.TextField(blank=True, default="")
    cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    performed_at = models.DateField(default=_today)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-performed_at", "-created_at"]
