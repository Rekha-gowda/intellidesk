from django.conf import settings
from django.db import models
from django.utils.text import slugify


class KnowledgeArticle(models.Model):
    CATEGORIES = [
        ("Network", "Network"),
        ("Hardware", "Hardware"),
        ("Software", "Software"),
        ("Access & Security", "Access & Security"),
        ("Email & Collaboration", "Email & Collaboration"),
        ("Cloud & DevOps", "Cloud & DevOps"),
        ("Account & Billing", "Account & Billing"),
    ]

    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    category = models.CharField(max_length=60, choices=CATEGORIES, default="Software")
    summary = models.CharField(max_length=300)
    content = models.TextField()
    tags = models.JSONField(default=list, blank=True)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="kb_articles",
    )
    views_count = models.PositiveIntegerField(default=0)
    helpful_count = models.PositiveIntegerField(default=0)
    not_helpful_count = models.PositiveIntegerField(default=0)
    is_published = models.BooleanField(default=True)
    is_featured = models.BooleanField(default=False)
    read_time_minutes = models.PositiveIntegerField(default=3)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_featured", "-helpful_count", "-updated_at"]

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.title)[:190] or "article"
            slug = base
            i = 1
            while KnowledgeArticle.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                i += 1
                slug = f"{base}-{i}"
            self.slug = slug
        super().save(*args, **kwargs)

    @property
    def helpful_ratio(self):
        total = self.helpful_count + self.not_helpful_count
        if total == 0:
            return 100
        return round((self.helpful_count / total) * 100)

    def __str__(self):
        return self.title
