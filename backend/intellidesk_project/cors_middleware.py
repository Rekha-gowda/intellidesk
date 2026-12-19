from django.conf import settings
from django.http import HttpResponse


class SimpleCORSMiddleware:
    """Zero-dependency CORS middleware for local SPA development and API clients."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        origin = request.headers.get("Origin")
        if request.method == "OPTIONS":
            response = HttpResponse(status=204)
        else:
            response = self.get_response(request)

        allowed = getattr(settings, "CORS_ALLOWED_ORIGINS", [])
        if origin and (settings.DEBUG or origin in allowed or "*" in allowed):
            response["Access-Control-Allow-Origin"] = origin
            response["Access-Control-Allow-Credentials"] = "true"
            response["Access-Control-Allow-Headers"] = (
                "Authorization, Content-Type, Accept, Origin, X-Requested-With"
            )
            response["Access-Control-Allow-Methods"] = (
                "GET, POST, PUT, PATCH, DELETE, OPTIONS"
            )
            response["Access-Control-Expose-Headers"] = "Content-Disposition"
        return response
