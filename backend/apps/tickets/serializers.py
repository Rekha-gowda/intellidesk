from rest_framework import serializers
from .models import SLAPolicy, Ticket, TicketActivity, TicketComment


class SLAPolicySerializer(serializers.ModelSerializer):
    class Meta:
        model = SLAPolicy
        fields = [
            "id",
            "priority",
            "response_time_minutes",
            "resolution_time_hours",
            "escalation_threshold_pct",
            "description",
            "updated_at",
        ]


class TicketCommentSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.full_name", read_only=True, default="System")
    author_role = serializers.CharField(source="author.role", read_only=True, default="system")
    author_avatar_color = serializers.CharField(source="author.avatar_color", read_only=True, default="#4f46e5")

    class Meta:
        model = TicketComment
        fields = [
            "id",
            "ticket",
            "author",
            "author_name",
            "author_role",
            "author_avatar_color",
            "body",
            "is_internal",
            "created_at",
        ]
        read_only_fields = ["id", "ticket", "author", "created_at"]


class TicketActivitySerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.full_name", read_only=True, default="IntelliDesk Automation")

    class Meta:
        model = TicketActivity
        fields = ["id", "event_type", "description", "actor_name", "created_at"]


class TicketListSerializer(serializers.ModelSerializer):
    requester_name = serializers.CharField(source="requester.full_name", read_only=True)
    requester_email = serializers.CharField(source="requester.email", read_only=True)
    requester_avatar_color = serializers.CharField(source="requester.avatar_color", read_only=True)
    assigned_to_name = serializers.CharField(source="assigned_to.full_name", read_only=True, default=None)
    assigned_to_avatar_color = serializers.CharField(source="assigned_to.avatar_color", read_only=True, default="#64748b")
    department_name = serializers.CharField(source="department.name", read_only=True, default=None)
    department_color = serializers.CharField(source="department.color", read_only=True, default="#6366f1")
    asset_tag = serializers.CharField(source="linked_asset.asset_tag", read_only=True, default=None)
    asset_name = serializers.CharField(source="linked_asset.name", read_only=True, default=None)
    sla_status = serializers.ReadOnlyField()
    sla_progress_pct = serializers.ReadOnlyField()
    resolution_time_hours = serializers.ReadOnlyField()
    comment_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Ticket
        fields = [
            "id",
            "ticket_number",
            "title",
            "description",
            "category",
            "priority",
            "status",
            "requester",
            "requester_name",
            "requester_email",
            "requester_avatar_color",
            "assigned_to",
            "assigned_to_name",
            "assigned_to_avatar_color",
            "department",
            "department_name",
            "department_color",
            "linked_asset",
            "asset_tag",
            "asset_name",
            "ai_predicted_category",
            "ai_predicted_priority",
            "ai_confidence",
            "auto_assigned",
            "response_due_at",
            "sla_due_at",
            "first_responded_at",
            "resolved_at",
            "sla_breached",
            "is_escalated",
            "sla_status",
            "sla_progress_pct",
            "resolution_time_hours",
            "csat_rating",
            "comment_count",
            "created_at",
            "updated_at",
        ]


class TicketDetailSerializer(TicketListSerializer):
    comments = serializers.SerializerMethodField()
    activities = TicketActivitySerializer(many=True, read_only=True)

    class Meta(TicketListSerializer.Meta):
        fields = TicketListSerializer.Meta.fields + [
            "ai_suggested_solution",
            "ai_keyword_drivers",
            "ai_recommended_articles",
            "resolution_notes",
            "csat_feedback",
            "closed_at",
            "comments",
            "activities",
        ]

    def get_comments(self, obj):
        request = self.context.get("request")
        qs = obj.comments.select_related("author")
        if request and not request.user.is_staff_support:
            qs = qs.filter(is_internal=False)
        return TicketCommentSerializer(qs, many=True).data
