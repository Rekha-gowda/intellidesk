from django.contrib.auth import authenticate
from rest_framework import serializers
from .models import AuditLog, Department, Notification, SystemSetting, User


class DepartmentSerializer(serializers.ModelSerializer):
    member_count = serializers.IntegerField(read_only=True, default=0)
    support_count = serializers.IntegerField(read_only=True, default=0)
    open_ticket_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Department
        fields = [
            "id",
            "name",
            "code",
            "description",
            "email",
            "color",
            "is_support_team",
            "member_count",
            "support_count",
            "open_ticket_count",
            "created_at",
        ]


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.ReadOnlyField()
    department_name = serializers.CharField(source="department.name", read_only=True, default=None)
    department_color = serializers.CharField(source="department.color", read_only=True, default=None)
    active_ticket_count = serializers.IntegerField(read_only=True, default=0)
    resolved_ticket_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "role",
            "department",
            "department_name",
            "department_color",
            "job_title",
            "phone",
            "location",
            "employee_id",
            "availability",
            "skills",
            "max_concurrent_tickets",
            "avatar_color",
            "is_active",
            "active_ticket_count",
            "resolved_ticket_count",
            "date_joined",
            "last_login",
        ]
        read_only_fields = ["id", "employee_id", "date_joined", "last_login"]


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    username = serializers.CharField(max_length=150, required=False, allow_blank=True)
    password = serializers.CharField(min_length=6, write_only=True)
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True, default="")
    department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all(), required=False, allow_null=True
    )
    job_title = serializers.CharField(max_length=120, required=False, default="Employee")
    location = serializers.CharField(max_length=120, required=False, default="HQ - Main Campus")

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def create(self, validated_data):
        email = validated_data["email"]
        base_username = (validated_data.get("username") or email.split("@")[0]).strip()
        username = base_username
        counter = 1
        while User.objects.filter(username__iexact=username).exists():
            counter += 1
            username = f"{base_username}{counter}"

        palette = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#14b8a6"]
        color = palette[hash(email) % len(palette)]

        user = User.objects.create_user(
            username=username,
            email=email,
            password=validated_data["password"],
            first_name=validated_data["first_name"].strip(),
            last_name=validated_data.get("last_name", "").strip(),
            role=User.Role.EMPLOYEE,  # Public signup is strictly Employee role
            department=validated_data.get("department"),
            job_title=validated_data.get("job_title", "Employee"),
            location=validated_data.get("location", "HQ - Main Campus"),
            avatar_color=color,
        )
        return user


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField(help_text="Email or username")
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        identifier = attrs["identifier"].strip()
        password = attrs["password"]

        user = User.objects.filter(email__iexact=identifier).first()
        if user is None:
            user = User.objects.filter(username__iexact=identifier).first()

        if user is None:
            raise serializers.ValidationError("Invalid credentials. Please check your email and password.")

        authed = authenticate(username=user.username, password=password)
        if authed is None:
            raise serializers.ValidationError("Invalid credentials. Please check your email and password.")
        if not authed.is_active:
            raise serializers.ValidationError("This account has been deactivated by an administrator.")

        attrs["user"] = authed
        return attrs


class AdminUserCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(min_length=6, write_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "password",
            "first_name",
            "last_name",
            "role",
            "department",
            "job_title",
            "phone",
            "location",
            "availability",
            "skills",
            "max_concurrent_tickets",
            "avatar_color",
            "is_active",
        ]

    def create(self, validated_data):
        password = validated_data.pop("password")
        validated_data["email"] = validated_data["email"].strip().lower()
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ["id", "title", "message", "level", "category", "link", "is_read", "created_at"]


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.full_name", read_only=True, default="System")
    actor_role = serializers.CharField(source="actor.role", read_only=True, default="system")

    class Meta:
        model = AuditLog
        fields = [
            "id",
            "actor",
            "actor_name",
            "actor_role",
            "action",
            "entity_type",
            "entity_id",
            "summary",
            "metadata",
            "ip_address",
            "created_at",
        ]


class SystemSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = SystemSetting
        fields = ["id", "key", "value", "description", "updated_at"]
