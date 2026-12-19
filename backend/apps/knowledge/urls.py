from django.urls import path
from .views import (
    KnowledgeArticleDetailView,
    KnowledgeArticleListCreateView,
    KnowledgeArticleVoteView,
)

urlpatterns = [
    path("", KnowledgeArticleListCreateView.as_view(), name="kb-list"),
    path("<int:pk>/", KnowledgeArticleDetailView.as_view(), name="kb-detail"),
    path("<int:pk>/vote/", KnowledgeArticleVoteView.as_view(), name="kb-vote"),
]
