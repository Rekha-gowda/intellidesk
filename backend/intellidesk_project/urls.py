from pathlib import Path
from django.conf import settings
from django.contrib import admin
from django.http import FileResponse, HttpResponse, JsonResponse
from django.urls import include, path, re_path


def health_check(_request):
    return JsonResponse({"status": "ok", "service": "IntelliDesk API", "version": "1.0.0"})


def spa_index(_request):
    index_path = Path(settings.FRONTEND_DIST_DIR) / "index.html"
    if index_path.exists():
        return FileResponse(open(index_path, "rb"), content_type="text/html")
    return HttpResponse(
        "<h1>IntelliDesk API is running</h1><p>Build the frontend with <code>npm run build</code> in <code>frontend/</code>.</p>",
        content_type="text/html",
    )


urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("api/health/", health_check, name="health-check"),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/tickets/", include("apps.tickets.urls")),
    path("api/assets/", include("apps.assets.urls")),
    path("api/knowledge/", include("apps.knowledge.urls")),
    path("api/ai/", include("apps.ai_engine.urls")),
    path("api/analytics/", include("apps.analytics.urls")),
    # Catch-all for React SPA client-side routing
    re_path(r"^(?!api/|django-admin/|assets/|media/).*$", spa_index, name="spa-index"),
]
