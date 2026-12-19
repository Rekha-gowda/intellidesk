from django.contrib import admin
from .models import AuditLog, Department, Notification, SystemSetting, User

admin.site.register(User)
admin.site.register(Department)
admin.site.register(Notification)
admin.site.register(AuditLog)
admin.site.register(SystemSetting)
