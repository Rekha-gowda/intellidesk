from django.db.models import F, Q
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import AuditLog
from apps.accounts.permissions import IsSupportOrAbove
from .models import KnowledgeArticle
from .serializers import KnowledgeArticleSerializer


class KnowledgeArticleListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsSupportOrAbove()]

    def get(self, request):
        qs = KnowledgeArticle.objects.select_related("author")
        if not (request.user.is_authenticated and request.user.is_staff_support):
            qs = qs.filter(is_published=True)

        category = request.query_params.get("category")
        search = request.query_params.get("search")
        if category and category != "All":
            qs = qs.filter(category=category)
        if search:
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(summary__icontains=search)
                | Q(content__icontains=search)
                | Q(category__icontains=search)
            )
        return Response(KnowledgeArticleSerializer(qs, many=True).data)

    def post(self, request):
        serializer = KnowledgeArticleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        article = serializer.save(author=request.user)
        AuditLog.record(
            actor=request.user,
            action="KB_ARTICLE_CREATED",
            entity_type="KnowledgeArticle",
            entity_id=article.id,
            summary=f"Published knowledge base article: {article.title}.",
            request=request,
        )
        return Response(KnowledgeArticleSerializer(article).data, status=status.HTTP_201_CREATED)


class KnowledgeArticleDetailView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsSupportOrAbove()]

    def get(self, request, pk):
        article = KnowledgeArticle.objects.select_related("author").filter(pk=pk).first()
        if not article:
            return Response({"detail": "Article not found."}, status=status.HTTP_404_NOT_FOUND)
        if not article.is_published and not (request.user.is_authenticated and request.user.is_staff_support):
            return Response({"detail": "Article not found."}, status=status.HTTP_404_NOT_FOUND)
        KnowledgeArticle.objects.filter(pk=pk).update(views_count=F("views_count") + 1)
        article.refresh_from_db()
        return Response(KnowledgeArticleSerializer(article).data)

    def patch(self, request, pk):
        article = KnowledgeArticle.objects.filter(pk=pk).first()
        if not article:
            return Response({"detail": "Article not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = KnowledgeArticleSerializer(article, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        article = serializer.save()
        return Response(KnowledgeArticleSerializer(article).data)

    def delete(self, request, pk):
        if not request.user.is_manager_or_above:
            return Response({"detail": "Manager or Admin privileges required."}, status=status.HTTP_403_FORBIDDEN)
        article = KnowledgeArticle.objects.filter(pk=pk).first()
        if not article:
            return Response({"detail": "Article not found."}, status=status.HTTP_404_NOT_FOUND)
        article.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class KnowledgeArticleVoteView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        helpful = bool(request.data.get("helpful", True))
        article = KnowledgeArticle.objects.filter(pk=pk).first()
        if not article:
            return Response({"detail": "Article not found."}, status=status.HTTP_404_NOT_FOUND)
        if helpful:
            KnowledgeArticle.objects.filter(pk=pk).update(helpful_count=F("helpful_count") + 1)
        else:
            KnowledgeArticle.objects.filter(pk=pk).update(not_helpful_count=F("not_helpful_count") + 1)
        article.refresh_from_db()
        return Response(KnowledgeArticleSerializer(article).data)
