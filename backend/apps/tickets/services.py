from django.db.models import Count, Q
from django.utils import timezone

from apps.accounts.models import Notification, User
from .models import Ticket, TicketActivity


def auto_assign_ticket(ticket: Ticket, actor=None):
    """Assign ticket to the best available IT Support agent based on department, status & workload."""
    base_qs = (
        User.objects.filter(role="it_support", is_active=True)
        .exclude(availability="offline")
        .annotate(
            open_load=Count(
                "assigned_tickets",
                filter=Q(assigned_tickets__status__in=["open", "in_progress", "pending"]),
            )
        )
        .select_related("department")
    )

    candidates = list(base_qs)
    if not candidates:
        # Fallback: include offline agents if everyone is offline
        candidates = list(
            User.objects.filter(role="it_support", is_active=True).annotate(
                open_load=Count(
                    "assigned_tickets",
                    filter=Q(assigned_tickets__status__in=["open", "in_progress", "pending"]),
                )
            )
        )
    if not candidates:
        return None

    dept_candidates = [c for c in candidates if ticket.department_id and c.department_id == ticket.department_id]
    pool = dept_candidates if dept_candidates else candidates

    # Rank: Online > Busy > Offline, then lowest utilization ratio
    avail_rank = {"online": 0, "busy": 1, "offline": 2}
    pool.sort(
        key=lambda u: (
            avail_rank.get(u.availability, 2),
            u.open_load / max(u.max_concurrent_tickets, 1),
            u.open_load,
        )
    )
    chosen = pool[0]
    ticket.assigned_to = chosen
    ticket.auto_assigned = True
    ticket.save(update_fields=["assigned_to", "auto_assigned", "updated_at"])

    TicketActivity.objects.create(
        ticket=ticket,
        actor=actor,
        event_type="assignment",
        description=f"Auto-assigned to {chosen.full_name} ({chosen.open_load} active tickets in queue).",
    )
    Notification.objects.create(
        recipient=chosen,
        title=f"New Ticket Assigned: {ticket.ticket_number}",
        message=f"[{ticket.priority.upper()}] {ticket.title} has been routed to you by IntelliDesk Auto-Assign.",
        level="warning" if ticket.priority in ("critical", "high") else "info",
        category="ticket",
        link=f"/tickets?open={ticket.id}",
    )
    return chosen


def scan_sla_breaches():
    """Inspect active tickets for SLA warnings (>=75%) and breaches (>=100%). Notify managers."""
    now = timezone.now()
    active_tickets = Ticket.objects.filter(
        status__in=["open", "in_progress", "pending"],
        sla_due_at__isnull=False,
    ).select_related("assigned_to", "requester")

    managers = list(User.objects.filter(role__in=["manager", "admin"], is_active=True))
    breached_count = 0
    at_risk_count = 0

    for ticket in active_tickets:
        total_sec = max((ticket.sla_due_at - ticket.created_at).total_seconds(), 1)
        remaining_sec = (ticket.sla_due_at - now).total_seconds()
        pct_elapsed = ((total_sec - remaining_sec) / total_sec) * 100

        if now >= ticket.sla_due_at:
            if not ticket.sla_breached:
                ticket.sla_breached = True
                ticket.is_escalated = True
                ticket.save(update_fields=["sla_breached", "is_escalated", "updated_at"])
                TicketActivity.objects.create(
                    ticket=ticket,
                    actor=None,
                    event_type="sla",
                    description="SLA target breached — ticket automatically escalated to Managers.",
                )
                for mgr in managers:
                    Notification.objects.create(
                        recipient=mgr,
                        title=f"SLA BREACH: {ticket.ticket_number}",
                        message=f"{ticket.title} ({ticket.priority.upper()}) exceeded its SLA resolution target.",
                        level="danger",
                        category="sla",
                        link=f"/tickets?open={ticket.id}",
                    )
                if ticket.assigned_to:
                    Notification.objects.create(
                        recipient=ticket.assigned_to,
                        title=f"Urgent SLA Breach: {ticket.ticket_number}",
                        message=f"Please prioritize resolving '{ticket.title}' immediately.",
                        level="danger",
                        category="sla",
                        link=f"/tickets?open={ticket.id}",
                    )
            breached_count += 1
        elif pct_elapsed >= 75:
            at_risk_count += 1
            if not ticket.sla_alert_sent:
                ticket.sla_alert_sent = True
                ticket.save(update_fields=["sla_alert_sent", "updated_at"])
                for mgr in managers:
                    Notification.objects.create(
                        recipient=mgr,
                        title=f"SLA Warning: {ticket.ticket_number}",
                        message=f"{ticket.title} has used {round(pct_elapsed)}% of its SLA window.",
                        level="warning",
                        category="sla",
                        link=f"/tickets?open={ticket.id}",
                    )

    return {
        "scanned": active_tickets.count(),
        "breached": breached_count,
        "at_risk": at_risk_count,
        "timestamp": now.isoformat(),
    }
