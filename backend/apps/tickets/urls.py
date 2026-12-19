from django.urls import path
from .views import (
    SLAPolicyListView,
    SLAScanView,
    TicketAutoAssignView,
    TicketBulkActionView,
    TicketCommentView,
    TicketDetailView,
    TicketExportCSVView,
    TicketListCreateView,
    TicketRateCSATView,
)

urlpatterns = [
    path("", TicketListCreateView.as_view(), name="tickets-list"),
    path("bulk-action/", TicketBulkActionView.as_view(), name="tickets-bulk-action"),
    path("export/csv/", TicketExportCSVView.as_view(), name="tickets-export-csv"),
    path("sla/policies/", SLAPolicyListView.as_view(), name="sla-policies"),
    path("sla/scan/", SLAScanView.as_view(), name="sla-scan"),
    path("<int:pk>/", TicketDetailView.as_view(), name="tickets-detail"),
    path("<int:pk>/comments/", TicketCommentView.as_view(), name="tickets-comments"),
    path("<int:pk>/auto-assign/", TicketAutoAssignView.as_view(), name="tickets-auto-assign"),
    path("<int:pk>/rate/", TicketRateCSATView.as_view(), name="tickets-rate"),
]
