import os

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "intellidesk_project.settings")

try:
    from celery import Celery
    from celery.schedules import crontab

    app = Celery("intellidesk")
    app.config_from_object("django.conf:settings", namespace="CELERY")
    app.autodiscover_tasks()

    app.conf.beat_schedule = {
        "monitor-sla-breaches-every-5-mins": {
            "task": "apps.tickets.tasks.check_sla_breaches_task",
            "schedule": crontab(minute="*/5"),
        },
    }
except ImportError:
    app = None
