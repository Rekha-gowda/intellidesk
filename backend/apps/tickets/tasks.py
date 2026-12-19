"""Celery background tasks with automatic synchronous fallback when Redis/Celery isn't installed."""
from .services import scan_sla_breaches

try:
    from celery import shared_task

    @shared_task
    def check_sla_breaches_task():
        return scan_sla_breaches()

    @shared_task
    def notify_ticket_event_task(recipient_id, title, message, level="info", link=""):
        from apps.accounts.models import Notification
        Notification.objects.create(
            recipient_id=recipient_id,
            title=title,
            message=message,
            level=level,
            category="ticket",
            link=link,
        )
        return True
except ImportError:
    def check_sla_breaches_task():
        return scan_sla_breaches()

    def notify_ticket_event_task(recipient_id, title, message, level="info", link=""):
        from apps.accounts.models import Notification
        Notification.objects.create(
            recipient_id=recipient_id,
            title=title,
            message=message,
            level=level,
            category="ticket",
            link=link,
        )
        return True
