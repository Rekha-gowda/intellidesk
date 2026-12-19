from datetime import timedelta
from django.conf import settings
from django.db import models
from django.utils import timezone


class SLAPolicy(models.Model):
    PRIORITY_CHOICES = [
        ("critical", "Critical"),
        ("high", "High"),
        ("medium", "Medium"),
        ("low", "Low"),
    ]
    priority = models.CharField(max_length=16, choices=PRIORITY_CHOICES, unique=True)
    response_time_minutes = models.PositiveIntegerField(default=60)
    resolution_time_hours = models.PositiveIntegerField(default=12)
    escalation_threshold_pct = models.PositiveIntegerField(default=75)
    description = models.CharField(max_length=255, blank=True, default="")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["resolution_time_hours"]

    @classmethod
    def get_hours_for_priority(cls, priority: str) -> int:
        defaults = {"critical": 2, "high": 4, "medium": 12, "low": 24}
        policy = cls.objects.filter(priority=priority).first()
        return policy.resolution_time_hours if policy else defaults.get(priority, 12)

    @classmethod
    def get_response_minutes_for_priority(cls, priority: str) -> int:
        defaults = {"critical": 15, "high": 30, "medium": 120, "low": 240}
        policy = cls.objects.filter(priority=priority).first()
        return policy.response_time_minutes if policy else defaults.get(priority, 120)

    def __str__(self):
        return f"{self.priority.upper()} SLA ({self.resolution_time_hours}h)"


class Ticket(models.Model):
    class Priority(models.TextChoices):
        CRITICAL = "critical", "Critical"
        HIGH = "high", "High"
        MEDIUM = "medium", "Medium"
        LOW = "low", "Low"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        IN_PROGRESS = "in_progress", "In Progress"
        PENDING = "pending", "Pending User"
        RESOLVED = "resolved", "Resolved"
        CLOSED = "closed", "Closed"

    ticket_number = models.CharField(max_length=24, unique=True, blank=True, db_index=True)
    title = models.CharField(max_length=220)
    description = models.TextField()
    category = models.CharField(max_length=60, default="Software")
    priority = models.CharField(max_length=16, choices=Priority.choices, default=Priority.MEDIUM)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPEN)

    requester = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="submitted_tickets"
    )
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_tickets",
    )
    department = models.ForeignKey(
        "accounts.Department",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tickets",
    )
    linked_asset = models.ForeignKey(
        "assets.Asset",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tickets",
    )

    # AI metadata
    ai_predicted_category = models.CharField(max_length=60, blank=True, default="")
    ai_predicted_priority = models.CharField(max_length=16, blank=True, default="")
    ai_confidence = models.FloatField(default=0.0)
    ai_suggested_solution = models.TextField(blank=True, default="")
    ai_keyword_drivers = models.JSONField(default=list, blank=True)
    ai_recommended_articles = models.JSONField(default=list, blank=True)
    auto_assigned = models.BooleanField(default=False)

    # SLA & Timestamps
    response_due_at = models.DateTimeField(null=True, blank=True)
    sla_due_at = models.DateTimeField(null=True, blank=True)
    first_responded_at = models.DateTimeField(null=True, blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    sla_breached = models.BooleanField(default=False)
    sla_alert_sent = models.BooleanField(default=False)
    is_escalated = models.BooleanField(default=False)

    # Resolution & CSAT
    resolution_notes = models.TextField(blank=True, default="")
    csat_rating = models.PositiveSmallIntegerField(null=True, blank=True)
    csat_feedback = models.TextField(blank=True, default="")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        is_new = self.pk is None
        super().save(*args, **kwargs)
        updates = {}
        if not self.ticket_number:
            self.ticket_number = f"INT-{1000 + self.pk}"
            updates["ticket_number"] = self.ticket_number
        if is_new and not self.sla_due_at:
            base = self.created_at or timezone.now()
            hours = SLAPolicy.get_hours_for_priority(self.priority)
            mins = SLAPolicy.get_response_minutes_for_priority(self.priority)
            self.sla_due_at = base + timedelta(hours=hours)
            self.response_due_at = base + timedelta(minutes=mins)
            updates["sla_due_at"] = self.sla_due_at
            updates["response_due_at"] = self.response_due_at
        if updates:
            Ticket.objects.filter(pk=self.pk).update(**updates)

    @property
    def sla_status(self):
        if self.status in (self.Status.RESOLVED, self.Status.CLOSED):
            if self.sla_breached:
                return "resolved_late"
            if self.resolved_at and self.sla_due_at and self.resolved_at > self.sla_due_at:
                return "resolved_late"
            return "met"
        if not self.sla_due_at:
            return "on_track"
        now = timezone.now()
        if now >= self.sla_due_at:
            return "breached"
        total_seconds = max((self.sla_due_at - self.created_at).total_seconds(), 1)
        remaining = (self.sla_due_at - now).total_seconds()
        pct_elapsed = ((total_seconds - remaining) / total_seconds) * 100
        if pct_elapsed >= 75:
            return "at_risk"
        return "on_track"

    @property
    def sla_progress_pct(self):
        if not self.sla_due_at or not self.created_at:
            return 0
        total = max((self.sla_due_at - self.created_at).total_seconds(), 1)
        end = self.resolved_at if (self.status in ("resolved", "closed") and self.resolved_at) else timezone.now()
        elapsed = max((end - self.created_at).total_seconds(), 0)
        return round(min((elapsed / total) * 100, 100), 1)

    @property
    def resolution_time_hours(self):
        if not self.resolved_at or not self.created_at:
            return None
        return round((self.resolved_at - self.created_at).total_seconds() / 3600, 2)

    def __str__(self):
        return f"{self.ticket_number}: {self.title}"


class TicketComment(models.Model):
    ticket = models.ForeignKey(Ticket, on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="ticket_comments"
    )
    body = models.TextField()
    is_internal = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]


class TicketActivity(models.Model):
    ticket = models.ForeignKey(Ticket, on_delete=models.CASCADE, related_name="activities")
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    event_type = models.CharField(max_length=40, default="update")
    description = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
