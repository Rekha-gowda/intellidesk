from rest_framework import serializers
from .models import KnowledgeArticle


class KnowledgeArticleSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.full_name", read_only=True, default="IntelliDesk Team")
    helpful_ratio = serializers.ReadOnlyField()

    class Meta:
        model = KnowledgeArticle
        fields = [
            "id",
            "title",
            "slug",
            "category",
            "summary",
            "content",
            "tags",
            "author",
            "author_name",
            "views_count",
            "helpful_count",
            "not_helpful_count",
            "helpful_ratio",
            "is_published",
            "is_featured",
            "read_time_minutes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "slug", "author", "views_count", "helpful_count", "not_helpful_count", "created_at", "updated_at"]
