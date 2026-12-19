import csv
from datetime import timedelta
from django.db.models import Count, Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import AuditLog, Department, Notification, User
from apps.accounts.permissions import IsAdminRole, IsManagerOrAbove, IsSupportOrAbove
from apps.ai_engine.classifier import predict_ticket
from .models import SLAPolicy, Ticket, TicketActivity, TicketComment
from .serializers import (
    SLAPolicySerializer,
    TicketCommentSerializer,
    TicketDetailSerializer,
    TicketListSerializer,
)
from .services import auto_assign_ticket, scan_sla_breaches


def _base_ticket_qs_for_user(user):
    qs = Ticket.objects.select_related(
        "requester", "assigned_to", "department", "linked_asset"
    ).annotate(comment_count=Count("comments", distinct=True))
    if user.is_manager_or_above:
        return qs
    if user.role == User.Role.IT_SUPPORT:
        # IT support sees assigned tickets + unassigned tickets in their department + their own submitted tickets
        q = Q(assigned_to=user) | Q(requester=user)
        if user.department_id:
            q |= Q(department_id=user.department_id)
        return qs.filter(q).distinct()
    # Employees strictly see only tickets they submitted
    return qs.filter(requester=user)


class TicketListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = _base_ticket_qs_for_user(request.user)
        t_status = request.query_params.get("status")
        priority = request.query_params.get("priority")
        category = request.query_params.get("category")
        department = request.query_params.get("department")
        assigned = request.query_params.get("assigned")
        sla = request.query_params.get("sla")
        search = request.query_params.get("search")

        if t_status and t_status != "all":
            if t_status == "active":
                qs = qs.filter(status__in=["open", "in_progress", "pending"])
            else:
                qs = qs.filter(status=t_status)
        if priority and priority != "all":
            qs = qs.filter(priority=priority)
        if category and category != "all":
            qs = qs.filter(category=category)
        if department and department != "all":
            qs = qs.filter(department_id=department)
        if assigned == "me":
            qs = qs.filter(assigned_to=request.user)
        elif assigned == "unassigned":
            qs = qs.filter(assigned_to__isnull=True)
        if search:
            qs = qs.filter(
                Q(ticket_number__icontains=search)
                | Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(category__icontains=search)
                | Q(requester__first_name__icontains=search)
                | Q(requester__last_name__icontains=search)
            )

        items = list(qs)
        if sla == "breached":
            items = [t for t in items if t.sla_status == "breached"]
        elif sla == "at_risk":
            items = [t for t in items if t.sla_status == "at_risk"]

        return Response(TicketListSerializer(items, many=True).data)

    def post(self, request):
        title = (request.data.get("title") or "").strip()
        description = (request.data.get("description") or "").strip()
        if not title or not description:
            return Response(
                {"detail": "Both title and description are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Always run real ML triage on submission
        ai_res = predict_ticket(title, description)

        use_ai = request.data.get("use_ai", True)
        category = request.data.get("category") or ai_res["category"]
        priority = request.data.get("priority") or ai_res["priority"]
        if use_ai and not request.data.get("category"):
            category = ai_res["category"]
        if use_ai and not request.data.get("priority"):
            priority = ai_res["priority"]

        dept = None
        if request.data.get("department"):
            dept = Department.objects.filter(pk=request.data["department"]).first()
        if not dept and ai_res.get("department_id"):
            dept = Department.objects.filter(pk=ai_res["department_id"]).first()

        linked_asset_id = request.data.get("linked_asset") or None

        ticket = Ticket.objects.create(
            title=title,
            description=description,
            category=category,
            priority=priority,
            requester=request.user,
            department=dept,
            linked_asset_id=linked_asset_id,
            ai_predicted_category=ai_res["category"],
            ai_predicted_priority=ai_res["priority"],
            ai_confidence=ai_res["confidence"],
            ai_suggested_solution=ai_res["suggested_solution"],
            ai_keyword_drivers=ai_res["keyword_drivers"],
            ai_recommended_articles=ai_res["recommended_articles"],
        )

        TicketActivity.objects.create(
            ticket=ticket,
            actor=request.user,
            event_type="created",
            description=f"Ticket created by {request.user.full_name}. AI classified as {ai_res['category']} / {ai_res['priority'].upper()} ({ai_res['confidence']}% confidence).",
        )

        # Auto-assign if no manual assignee was provided
        manual_assignee = request.data.get("assigned_to")
        if manual_assignee and request.user.is_staff_support:
            assignee = User.objects.filter(pk=manual_assignee).first()
            if assignee:
                ticket.assigned_to = assignee
                ticket.save(update_fields=["assigned_to"])
                TicketActivity.objects.create(
                    ticket=ticket,
                    actor=request.user,
                    event_type="assignment",
                    description=f"Manually assigned to {assignee.full_name}.",
                )
        elif request.data.get("auto_assign", True):
            auto_assign_ticket(ticket, actor=request.user)

        AuditLog.record(
            actor=request.user,
            action="TICKET_CREATED",
            entity_type="Ticket",
            entity_id=ticket.ticket_number,
            summary=f"Created ticket {ticket.ticket_number}: {ticket.title} [{ticket.priority.upper()}]",
            request=request,
        )

        ticket.refresh_from_db()
        return Response(
            TicketDetailSerializer(ticket, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class TicketDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def _get_authorized_ticket(self, request, pk):
        ticket = _base_ticket_qs_for_user(request.user).filter(pk=pk).first()
        return ticket

    def get(self, request, pk):
        ticket = self._get_authorized_ticket(request, pk)
        if not ticket:
            return Response({"detail": "Ticket not found or access denied."}, status=status.HTTP_404_NOT_FOUND)
        return Response(TicketDetailSerializer(ticket, context={"request": request}).data)

    def patch(self, request, pk):
        ticket = self._get_authorized_ticket(request, pk)
        if not ticket:
            return Response({"detail": "Ticket not found or access denied."}, status=status.HTTP_404_NOT_FOUND)

        if not request.user.is_staff_support:
            # Employees can only close/reopen their own ticket
            allowed_emp_statuses = {"closed", "open"}
            new_status = request.data.get("status")
            if new_status and new_status in allowed_emp_statuses:
                old = ticket.status
                ticket.status = new_status
                if new_status == "closed":
                    ticket.closed_at = timezone.now()
                ticket.save(update_fields=["status", "closed_at", "updated_at"])
                TicketActivity.objects.create(
                    ticket=ticket,
                    actor=request.user,
                    event_type="status",
                    description=f"Status changed from {old} to {new_status} by requester.",
                )
                return Response(TicketDetailSerializer(ticket, context={"request": request}).data)
            return Response({"detail": "Only IT Support staff can modify ticket fields."}, status=status.HTTP_403_FORBIDDEN)

        old_status = ticket.status
        old_priority = ticket.priority
        old_assignee_id = ticket.assigned_to_id

        for field in ("title", "description", "category", "priority", "status", "resolution_notes", "is_escalated"):
            if field in request.data:
                setattr(ticket, field, request.data[field])

        if "department" in request.data:
            ticket.department_id = request.data["department"] or None
        if "assigned_to" in request.data:
            ticket.assigned_to_id = request.data["assigned_to"] or None
            ticket.auto_assigned = False
        if "linked_asset" in request.data:
            ticket.linked_asset_id = request.data["linked_asset"] or None

        now = timezone.now()
        if ticket.priority != old_priority:
            hours = SLAPolicy.get_hours_for_priority(ticket.priority)
            ticket.sla_due_at = ticket.created_at + timedelta(hours=hours)
            ticket.sla_breached = now > ticket.sla_due_at if ticket.status not in ("resolved", "closed") else ticket.sla_breached
            TicketActivity.objects.create(
                ticket=ticket,
                actor=request.user,
                event_type="priority",
                description=f"Priority updated from {old_priority.upper()} to {ticket.priority.upper()}. SLA recalculated.",
            )

        if ticket.status != old_status:
            if ticket.status == "in_progress" and not ticket.first_responded_at:
                ticket.first_responded_at = now
            if ticket.status == "resolved":
                ticket.resolved_at = now
                if ticket.sla_due_at and now > ticket.sla_due_at:
                    ticket.sla_breached = True
                Notification.objects.create(
                    recipient=ticket.requester,
                    title=f"Ticket Resolved: {ticket.ticket_number}",
                    message=f"Your issue '{ticket.title}' has been resolved. Please rate our support!",
                    level="success",
                    category="ticket",
                    link=f"/tickets?open={ticket.id}",
                )
            elif ticket.status == "closed":
                ticket.closed_at = now
                if not ticket.resolved_at:
                    ticket.resolved_at = now
            elif ticket.status == "open" and old_status in ("resolved", "closed"):
                ticket.resolved_at = None
                ticket.closed_at = None

            TicketActivity.objects.create(
                ticket=ticket,
                actor=request.user,
                event_type="status",
                description=f"Status changed: {old_status.replace('_', ' ').title()} → {ticket.status.replace('_', ' ').title()}.",
            )

        if ticket.assigned_to_id != old_assignee_id:
            if ticket.assigned_to:
                TicketActivity.objects.create(
                    ticket=ticket,
                    actor=request.user,
                    event_type="assignment",
                    description=f"Assigned to {ticket.assigned_to.full_name}.",
                )
                Notification.objects.create(
                    recipient=ticket.assigned_to,
                    title=f"Ticket Assigned: {ticket.ticket_number}",
                    message=f"{request.user.full_name} assigned '{ticket.title}' to you.",
                    level="info",
                    category="ticket",
                    link=f"/tickets?open={ticket.id}",
                )
            else:
                TicketActivity.objects.create(
                    ticket=ticket,
                    actor=request.user,
                    event_type="assignment",
                    description="Ticket unassigned.",
                )

        ticket.save()
        AuditLog.record(
            actor=request.user,
            action="TICKET_UPDATED",
            entity_type="Ticket",
            entity_id=ticket.ticket_number,
            summary=f"Updated {ticket.ticket_number} (status: {ticket.status}, priority: {ticket.priority}).",
            request=request,
        )
        return Response(TicketDetailSerializer(ticket, context={"request": request}).data)

    def delete(self, request, pk):
        if not request.user.is_admin_role:
            return Response({"detail": "Only Super Administrators can delete tickets."}, status=status.HTTP_403_FORBIDDEN)
        ticket = Ticket.objects.filter(pk=pk).first()
        if not ticket:
            return Response({"detail": "Ticket not found."}, status=status.HTTP_404_NOT_FOUND)
        num = ticket.ticket_number
        ticket.delete()
        AuditLog.record(
            actor=request.user,
            action="TICKET_DELETED",
            entity_type="Ticket",
            entity_id=num,
            summary=f"Deleted ticket {num}.",
            request=request,
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class TicketCommentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        ticket = _base_ticket_qs_for_user(request.user).filter(pk=pk).first()
        if not ticket:
            return Response({"detail": "Ticket not found or access denied."}, status=status.HTTP_404_NOT_FOUND)

        body = (request.data.get("body") or "").strip()
        if not body:
            return Response({"detail": "Comment text cannot be empty."}, status=status.HTTP_400_BAD_REQUEST)

        is_internal = bool(request.data.get("is_internal", False))
        if is_internal and not request.user.is_staff_support:
            is_internal = False

        comment = TicketComment.objects.create(
            ticket=ticket,
            author=request.user,
            body=body,
            is_internal=is_internal,
        )

        # Record first response time when IT replies publicly
        if request.user.is_staff_support and not is_internal and not ticket.first_responded_at:
            ticket.first_responded_at = timezone.now()
            ticket.save(update_fields=["first_responded_at", "updated_at"])

        # Notify the other party
        if not is_internal:
            if request.user.id != ticket.requester_id:
                Notification.objects.create(
                    recipient=ticket.requester,
                    title=f"Reply on {ticket.ticket_number}",
                    message=f"{request.user.full_name}: {body[:120]}",
                    level="info",
                    category="ticket",
                    link=f"/tickets?open={ticket.id}",
                )
            elif ticket.assigned_to and request.user.id != ticket.assigned_to_id:
                Notification.objects.create(
                    recipient=ticket.assigned_to,
                    title=f"Requester Reply on {ticket.ticket_number}",
                    message=f"{request.user.full_name}: {body[:120]}",
                    level="info",
                    category="ticket",
                    link=f"/tickets?open={ticket.id}",
                )

        TicketActivity.objects.create(
            ticket=ticket,
            actor=request.user,
            event_type="note" if is_internal else "comment",
            description=f"{'Added internal troubleshooting note' if is_internal else 'Posted reply'}.",
        )
        return Response(TicketCommentSerializer(comment).data, status=status.HTTP_201_CREATED)


class TicketAutoAssignView(APIView):
    permission_classes = [IsSupportOrAbove]

    def post(self, request, pk):
        ticket = Ticket.objects.filter(pk=pk).first()
        if not ticket:
            return Response({"detail": "Ticket not found."}, status=status.HTTP_404_NOT_FOUND)
        agent = auto_assign_ticket(ticket, actor=request.user)
        if not agent:
            return Response({"detail": "No available IT Support agents found."}, status=status.HTTP_400_BAD_REQUEST)
        return Response({
            "detail": f"Ticket assigned to {agent.full_name}.",
            "ticket": TicketDetailSerializer(ticket, context={"request": request}).data,
        })


class TicketRateCSATView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        ticket = Ticket.objects.filter(pk=pk, requester=request.user).first()
        if not ticket:
            return Response({"detail": "Only the ticket requester can submit satisfaction feedback."}, status=status.HTTP_403_FORBIDDEN)
        rating = request.data.get("rating")
        try:
            rating = int(rating)
            assert 1 <= rating <= 5
        except Exception:
            return Response({"detail": "Rating must be an integer between 1 and 5."}, status=status.HTTP_400_BAD_REQUEST)
        ticket.csat_rating = rating
        ticket.csat_feedback = (request.data.get("feedback") or "").strip()
        ticket.save(update_fields=["csat_rating", "csat_feedback", "updated_at"])
        TicketActivity.objects.create(
            ticket=ticket,
            actor=request.user,
            event_type="csat",
            description=f"Requester submitted {rating}/5 CSAT satisfaction rating.",
        )
        return Response({"detail": "Thank you for your feedback!", "csat_rating": rating})


class SLAPolicyListView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [IsAuthenticated()]
        return [IsManagerOrAbove()]

    def get(self, request):
        policies = SLAPolicy.objects.all()
        return Response(SLAPolicySerializer(policies, many=True).data)

    def put(self, request):
        priority = request.data.get("priority")
        if priority not in ("critical", "high", "medium", "low"):
            return Response({"detail": "Invalid priority."}, status=status.HTTP_400_BAD_REQUEST)
        policy, _ = SLAPolicy.objects.update_or_create(
            priority=priority,
            defaults={
                "response_time_minutes": int(request.data.get("response_time_minutes", 60)),
                "resolution_time_hours": int(request.data.get("resolution_time_hours", 12)),
                "escalation_threshold_pct": int(request.data.get("escalation_threshold_pct", 75)),
                "description": request.data.get("description", ""),
            },
        )
        AuditLog.record(
            actor=request.user,
            action="SLA_POLICY_UPDATED",
            entity_type="SLAPolicy",
            entity_id=priority,
            summary=f"Updated {priority.upper()} SLA target to {policy.resolution_time_hours}h resolution / {policy.response_time_minutes}m response.",
            request=request,
        )
        return Response(SLAPolicySerializer(policy).data)


class SLAScanView(APIView):
    permission_classes = [IsSupportOrAbove]

    def post(self, request):
        result = scan_sla_breaches()
        AuditLog.record(
            actor=request.user,
            action="SLA_SCAN_TRIGGERED",
            entity_type="SLA",
            summary=f"Manual SLA check scanned {result['scanned']} tickets ({result['breached']} breached, {result['at_risk']} at risk).",
            metadata=result,
            request=request,
        )
        return Response(result)


class TicketExportCSVView(APIView):
    permission_classes = [IsSupportOrAbove]

    def get(self, request):
        qs = _base_ticket_qs_for_user(request.user)
        response = HttpResponse(content_type="text/csv")
        response["Content-Disposition"] = 'attachment; filename="intellidesk_tickets_export.csv"'
        writer = csv.writer(response)
        writer.writerow([
            "Ticket #", "Title", "Category", "Priority", "Status",
            "Requester", "Assignee", "Department", "SLA Status",
            "AI Confidence (%)", "CSAT", "Created At", "Resolved At",
        ])
        for t in qs:
            writer.writerow([
                t.ticket_number,
                t.title,
                t.category,
                t.priority,
                t.status,
                t.requester.full_name,
                t.assigned_to.full_name if t.assigned_to else "Unassigned",
                t.department.name if t.department else "",
                t.sla_status,
                t.ai_confidence,
                t.csat_rating or "",
                t.created_at.strftime("%Y-%m-%d %H:%M"),
                t.resolved_at.strftime("%Y-%m-%d %H:%M") if t.resolved_at else "",
            ])
        return response


class TicketBulkActionView(APIView):
    """Apply batch updates (status, priority, assignee, auto-assign, delete) to selected tickets."""
    permission_classes = [IsSupportOrAbove]

    def post(self, request):
        ticket_ids = request.data.get("ticket_ids") or []
        action = (request.data.get("action") or "").strip().lower()
        value = request.data.get("value")

        if not isinstance(ticket_ids, list) or not ticket_ids:
            return Response({"detail": "Select at least one ticket."}, status=status.HTTP_400_BAD_REQUEST)

        qs = _base_ticket_qs_for_user(request.user).filter(id__in=ticket_ids)
        tickets = list(qs)
        if not tickets:
            return Response({"detail": "No matching authorized tickets found."}, status=status.HTTP_404_NOT_FOUND)

        now = timezone.now()
        updated_count = 0

        if action == "status":
            if value not in ("open", "in_progress", "pending", "resolved", "closed"):
                return Response({"detail": "Invalid status value."}, status=status.HTTP_400_BAD_REQUEST)
            for t in tickets:
                if t.status == value:
                    continue
                old = t.status
                t.status = value
                if value == "in_progress" and not t.first_responded_at:
                    t.first_responded_at = now
                if value == "resolved":
                    t.resolved_at = now
                    if t.sla_due_at and now > t.sla_due_at:
                        t.sla_breached = True
                elif value == "closed":
                    t.closed_at = now
                    if not t.resolved_at:
                        t.resolved_at = now
                elif value == "open" and old in ("resolved", "closed"):
                    t.resolved_at = None
                    t.closed_at = None
                t.save()
                TicketActivity.objects.create(
                    ticket=t,
                    actor=request.user,
                    event_type="status",
                    description=f"Bulk status update: {old.replace('_', ' ').title()} → {value.replace('_', ' ').title()}.",
                )
                updated_count += 1

        elif action == "priority":
            if value not in ("critical", "high", "medium", "low"):
                return Response({"detail": "Invalid priority value."}, status=status.HTTP_400_BAD_REQUEST)
            for t in tickets:
                if t.priority == value:
                    continue
                old = t.priority
                t.priority = value
                hours = SLAPolicy.get_hours_for_priority(value)
                t.sla_due_at = t.created_at + timedelta(hours=hours)
                if t.status not in ("resolved", "closed"):
                    t.sla_breached = now > t.sla_due_at
                t.save()
                TicketActivity.objects.create(
                    ticket=t,
                    actor=request.user,
                    event_type="priority",
                    description=f"Bulk priority update: {old.upper()} → {value.upper()}. SLA recalculated.",
                )
                updated_count += 1

        elif action == "assign":
            assignee = User.objects.filter(pk=value).first() if value else None
            for t in tickets:
                t.assigned_to = assignee
                t.auto_assigned = False
                t.save(update_fields=["assigned_to", "auto_assigned", "updated_at"])
                TicketActivity.objects.create(
                    ticket=t,
                    actor=request.user,
                    event_type="assignment",
                    description=f"Bulk assigned to {assignee.full_name if assignee else 'Unassigned'}.",
                )
                updated_count += 1

        elif action == "auto_assign":
            for t in tickets:
                if auto_assign_ticket(t, actor=request.user):
                    updated_count += 1

        elif action == "delete":
            if not request.user.is_admin_role:
                return Response(
                    {"detail": "Only Super Administrators can bulk delete tickets."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            updated_count = len(tickets)
            Ticket.objects.filter(id__in=[t.id for t in tickets]).delete()
        else:
            return Response({"detail": "Unsupported bulk action."}, status=status.HTTP_400_BAD_REQUEST)

        AuditLog.record(
            actor=request.user,
            action="TICKET_BULK_ACTION",
            entity_type="Ticket",
            entity_id=",".join(str(t.id) for t in tickets[:10]),
            summary=f"Bulk '{action}' ({value or 'auto'}) applied to {updated_count} tickets.",
            request=request,
        )
        return Response({"detail": f"Updated {updated_count} ticket(s).", "updated_count": updated_count})

