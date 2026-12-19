from django.urls import path
from .views import AssetDetailView, AssetListCreateView, AssetMaintenanceView, AssetSummaryView

urlpatterns = [
    path("", AssetListCreateView.as_view(), name="assets-list"),
    path("summary/", AssetSummaryView.as_view(), name="assets-summary"),
    path("<int:pk>/", AssetDetailView.as_view(), name="assets-detail"),
    path("<int:pk>/maintenance/", AssetMaintenanceView.as_view(), name="assets-maintenance"),
]
