from django.urls import path
from .views import ModelMetricsView, PredictTicketView, RetrainModelView, SemanticKBSearchView

urlpatterns = [
    path("predict/", PredictTicketView.as_view(), name="ai-predict"),
    path("kb-search/", SemanticKBSearchView.as_view(), name="ai-kb-search"),
    path("metrics/", ModelMetricsView.as_view(), name="ai-metrics"),
    path("retrain/", RetrainModelView.as_view(), name="ai-retrain"),
]
