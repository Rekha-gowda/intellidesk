from collections import Counter
from datetime import timedelta
from django.db.models import Avg, Count, Q
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Department, User
from apps.assets.models import Asset
from apps.knowledge.models import KnowledgeArticle
from apps.tickets.models import Ticket


class DashboardOverviewView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        now = timezone.now()

        if user.is_manager_or_above:
            scope_qs = Ticket.objects.all()
        elif user.role == User.Role.IT_SUPPORT:
            q = Q(assigned_to=user) | Q(requester=user)
            if user.department_id:
                q |= Q(department_id=user.department_id)
            scope_qs = Ticket.objects.filter(q).distinct()
        else:
            scope_qs = Ticket.objects.filter(requester=user)

        tickets = list(scope_qs.select_related("department", "assigned_to", "requester"))
        total = len(tickets)
        open_count = sum(1 for t in tickets if t.status == "open")
        in_progress_count = sum(1 for t in tickets if t.status == "in_progress")
        pending_count = sum(1 for t in tickets if t.status == "pending")
        resolved_count = sum(1 for t in tickets if t.status in ("resolved", "closed"))
        active_count = open_count + in_progress_count + pending_count

        breached_active = sum(1 for t in tickets if t.sla_status == "breached")
        at_risk_active = sum(1 for t in tickets if t.sla_status == "at_risk")
        sla_met = sum(1 for t in tickets if t.sla_status in ("met", "on_track"))
        sla_compliance = round((sla_met / total) * 100, 1) if total > 0 else 100.0

        res_times = [t.resolution_time_hours for t in tickets if t.resolution_time_hours is not None]
        avg_res_hours = round(sum(res_times) / len(res_times), 1) if res_times else 0.0

        csat_scores = [t.csat_rating for t in tickets if t.csat_rating is not None]
        avg_csat = round(sum(csat_scores) / len(csat_scores), 2) if csat_scores else 4.7

        # 14-day trend series
        trend_labels = []
        trend_created = []
        trend_resolved = []
        for days_ago in range(13, -1, -1):
            day = (now - timedelta(days=days_ago)).date()
            trend_labels.append(day.strftime("%b %d"))
            trend_created.append(sum(1 for t in tickets if t.created_at.date() == day))
            trend_resolved.append(
                sum(1 for t in tickets if t.resolved_at and t.resolved_at.date() == day)
            )

        # Category & Priority distributions
        cat_counts = Counter(t.category for t in tickets)
        prio_counts = Counter(t.priority for t in tickets)
        status_counts = Counter(t.status for t in tickets)

        # Department performance
        dept_perf = []
        for dept in Department.objects.filter(is_support_team=True):
            d_tickets = [t for t in tickets if t.department_id == dept.id]
            d_total = len(d_tickets)
            d_resolved = sum(1 for t in d_tickets if t.status in ("resolved", "closed"))
            d_breached = sum(1 for t in d_tickets if t.sla_status in ("breached", "resolved_late"))
            d_res_times = [t.resolution_time_hours for t in d_tickets if t.resolution_time_hours is not None]
            dept_perf.append({
                "id": dept.id,
                "name": dept.name,
                "code": dept.code,
                "color": dept.color,
                "total": d_total,
                "open": d_total - d_resolved,
                "resolved": d_resolved,
                "breached": d_breached,
                "sla_compliance": round(((d_total - d_breached) / d_total) * 100, 1) if d_total else 100.0,
                "avg_resolution_hours": round(sum(d_res_times) / len(d_res_times), 1) if d_res_times else 0.0,
            })

        # Agent workload (visible to IT support & above)
        agent_workload = []
        if user.is_staff_support:
            agents = (
                User.objects.filter(role="it_support", is_active=True)
                .select_related("department")
                .annotate(
                    active_count=Count(
                        "assigned_tickets",
                        filter=Q(assigned_tickets__status__in=["open", "in_progress", "pending"]),
                        distinct=True,
                    ),
                    resolved_count=Count(
                        "assigned_tickets",
                        filter=Q(assigned_tickets__status__in=["resolved", "closed"]),
                        distinct=True,
                    ),
                    avg_rating=Avg("assigned_tickets__csat_rating"),
                )
            )
            for a in agents:
                util = round((a.active_count / max(a.max_concurrent_tickets, 1)) * 100)
                agent_workload.append({
                    "id": a.id,
                    "name": a.full_name,
                    "department": a.department.name if a.department else "General IT",
                    "department_color": a.department.color if a.department else "#6366f1",
                    "avatar_color": a.avatar_color,
                    "availability": a.availability,
                    "active_tickets": a.active_count,
                    "resolved_tickets": a.resolved_count,
                    "max_capacity": a.max_concurrent_tickets,
                    "utilization_pct": min(util, 100),
                    "csat": round(float(a.avg_rating), 1) if a.avg_rating else None,
                })

        # Asset stats
        asset_qs = Asset.objects.all() if user.is_staff_support else Asset.objects.filter(assigned_to=user)
        today = now.date()
        asset_summary = {
            "total": asset_qs.count(),
            "assigned": asset_qs.filter(status="assigned").count(),
            "available": asset_qs.filter(status="available").count(),
            "maintenance": asset_qs.filter(status="maintenance").count(),
            "expiring_soon": asset_qs.filter(
                warranty_expiry__gte=today, warranty_expiry__lte=today + timedelta(days=60)
            ).count(),
        }

        # Personal queue stats for IT support
        my_assigned_active = sum(
            1 for t in tickets if t.assigned_to_id == user.id and t.status in ("open", "in_progress", "pending")
        )
        my_assigned_resolved = sum(
            1 for t in tickets if t.assigned_to_id == user.id and t.status in ("resolved", "closed")
        )

        # AI triage stats
        ai_triaged_count = sum(1 for t in tickets if t.ai_confidence > 0)
        avg_ai_conf = (
            round(sum(t.ai_confidence for t in tickets if t.ai_confidence > 0) / ai_triaged_count, 1)
            if ai_triaged_count
            else 0.0
        )

        return Response({
            "role": user.role,
            "kpis": {
                "total_tickets": total,
                "active_tickets": active_count,
                "open_tickets": open_count,
                "in_progress_tickets": in_progress_count,
                "pending_tickets": pending_count,
                "resolved_tickets": resolved_count,
                "sla_breached": breached_active,
                "sla_at_risk": at_risk_active,
                "sla_compliance_pct": sla_compliance,
                "avg_resolution_hours": avg_res_hours,
                "avg_csat": avg_csat,
                "csat_responses": len(csat_scores),
                "total_users": User.objects.count() if user.is_manager_or_above else None,
                "total_kb_articles": KnowledgeArticle.objects.filter(is_published=True).count(),
                "my_assigned_active": my_assigned_active,
                "my_assigned_resolved": my_assigned_resolved,
                "auto_assigned_count": sum(1 for t in tickets if t.auto_assigned),
                "avg_ai_confidence": avg_ai_conf,
            },
            "trends": {
                "labels": trend_labels,
                "created": trend_created,
                "resolved": trend_resolved,
            },
            "by_category": [
                {"category": k, "count": v}
                for k, v in cat_counts.most_common()
            ],
            "by_priority": [
                {"priority": p, "count": prio_counts.get(p, 0)}
                for p in ("critical", "high", "medium", "low")
            ],
            "by_status": [
                {"status": s, "count": status_counts.get(s, 0)}
                for s in ("open", "in_progress", "pending", "resolved", "closed")
            ],
            "department_performance": dept_perf,
            "agent_workload": agent_workload,
            "assets": asset_summary,
        })
