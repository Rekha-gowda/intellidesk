from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models import Department, User
from apps.assets.models import Asset
from apps.knowledge.models import KnowledgeArticle
from apps.tickets.models import SLAPolicy, Ticket


class IntelliDeskAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.net_dept = Department.objects.create(name="Network Support", code="NET", is_support_team=True)
        self.sec_dept = Department.objects.create(name="Access & Security", code="SEC", is_support_team=True)

        self.admin = User.objects.create_superuser(
            username="admin_t", email="admin@test.io", password="Password123", role="admin", first_name="Admin"
        )
        self.manager = User.objects.create_user(
            username="mgr_t", email="mgr@test.io", password="Password123", role="manager", first_name="Manager"
        )
        self.agent = User.objects.create_user(
            username="agent_t", email="agent@test.io", password="Password123", role="it_support",
            department=self.net_dept, availability="online", first_name="Rohan",
        )
        self.employee = User.objects.create_user(
            username="emp_t", email="emp@test.io", password="Password123", role="employee", first_name="Ananya"
        )
        self.employee2 = User.objects.create_user(
            username="emp2_t", email="emp2@test.io", password="Password123", role="employee", first_name="Other"
        )

        SLAPolicy.objects.create(priority="critical", resolution_time_hours=2, response_time_minutes=15)
        SLAPolicy.objects.create(priority="medium", resolution_time_hours=12, response_time_minutes=120)

        self.kb = KnowledgeArticle.objects.create(
            title="Wi-Fi Connected No Internet Fix",
            category="Network",
            summary="Flush DNS and reconnect Wi-Fi adapter.",
            content="Run ipconfig /flushdns to resolve Wi-Fi DNS errors.",
            tags=["wifi", "dns", "internet"],
        )

        self.asset = Asset.objects.create(
            asset_tag="AST-TEST-1",
            name="Test MacBook",
            asset_type="laptop",
            assigned_to=self.employee,
            status="assigned",
        )

    def _auth_headers(self, email, password="Password123"):
        res = self.client.post("/api/auth/login/", {"identifier": email, "password": password}, format="json")
        self.assertEqual(res.status_code, 200)
        return {"HTTP_AUTHORIZATION": f"Bearer {res.data['tokens']['access']}"}

    def test_health_endpoint(self):
        res = self.client.get("/api/health/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "ok")

    def test_ai_prediction_endpoint(self):
        res = self.client.post(
            "/api/ai/predict/",
            {"title": "My laptop is connected to Wi-Fi, but the internet is not working."},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["category"], "Network")
        self.assertEqual(res.data["department_code"], "NET")
        self.assertGreater(res.data["confidence"], 40)

    def test_ticket_creation_ai_triage_and_auto_assign(self):
        headers = self._auth_headers("emp@test.io")
        res = self.client.post(
            "/api/tickets/",
            {
                "title": "Laptop connected to Wi-Fi but no internet",
                "description": "DNS probe finished no internet on floor 3.",
                "linked_asset": self.asset.id,
            },
            format="json",
            **headers,
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["category"], "Network")
        self.assertEqual(res.data["assigned_to"], self.agent.id)
        self.assertTrue(res.data["auto_assigned"])
        self.assertTrue(res.data["ticket_number"].startswith("INT-"))

    def test_rbac_employee_cannot_access_other_ticket_or_admin_endpoints(self):
        ticket = Ticket.objects.create(
            title="Private HR issue", description="Confidential", requester=self.employee2
        )
        headers = self._auth_headers("emp@test.io")

        # Cannot see another employee's ticket
        res = self.client.get(f"/api/tickets/{ticket.id}/", **headers)
        self.assertEqual(res.status_code, 404)

        # Cannot list all users
        res = self.client.get("/api/auth/users/", **headers)
        self.assertEqual(res.status_code, 403)

        # Cannot trigger AI retrain
        res = self.client.post("/api/ai/retrain/", {}, format="json", **headers)
        self.assertEqual(res.status_code, 403)

        # Cannot access audit logs
        res = self.client.get("/api/auth/audit-logs/", **headers)
        self.assertEqual(res.status_code, 403)

    def test_internal_notes_hidden_from_employee(self):
        emp_h = self._auth_headers("emp@test.io")
        ag_h = self._auth_headers("agent@test.io")

        created = self.client.post(
            "/api/tickets/",
            {"title": "Wi-Fi keeps disconnecting", "description": "Drops every 5 minutes."},
            format="json",
            **emp_h,
        )
        tid = created.data["id"]

        # Agent posts internal note and public reply
        self.client.post(f"/api/tickets/{tid}/comments/", {"body": "SECRET INTERNAL", "is_internal": True}, format="json", **ag_h)
        self.client.post(f"/api/tickets/{tid}/comments/", {"body": "PUBLIC REPLY", "is_internal": False}, format="json", **ag_h)

        emp_view = self.client.get(f"/api/tickets/{tid}/", **emp_h)
        bodies = [c["body"] for c in emp_view.data["comments"]]
        self.assertIn("PUBLIC REPLY", bodies)
        self.assertNotIn("SECRET INTERNAL", bodies)

        ag_view = self.client.get(f"/api/tickets/{tid}/", **ag_h)
        ag_bodies = [c["body"] for c in ag_view.data["comments"]]
        self.assertIn("SECRET INTERNAL", ag_bodies)

    def test_password_reset_and_token_revocation(self):
        headers = self._auth_headers("emp@test.io")
        reset_req = self.client.post("/api/auth/password-reset/", {"email": "emp@test.io"}, format="json")
        self.assertEqual(reset_req.status_code, 200)
        token = reset_req.data["demo_reset_token"]

        confirm = self.client.post(
            "/api/auth/password-reset/confirm/",
            {"token": token, "new_password": "NewPassword456"},
            format="json",
        )
        self.assertEqual(confirm.status_code, 200)

        # Old JWT should now be revoked via token_version increment
        me_old = self.client.get("/api/auth/me/", **headers)
        self.assertEqual(me_old.status_code, 401)

        # New password works
        new_h = self._auth_headers("emp@test.io", "NewPassword456")
        me_new = self.client.get("/api/auth/me/", **new_h)
        self.assertEqual(me_new.status_code, 200)

    def test_analytics_overview_and_sla_scan(self):
        mgr_h = self._auth_headers("mgr@test.io")
        res = self.client.get("/api/analytics/overview/", **mgr_h)
        self.assertEqual(res.status_code, 200)
        self.assertIn("kpis", res.data)
        self.assertIn("trends", res.data)

        scan = self.client.post("/api/tickets/sla/scan/", {}, format="json", **mgr_h)
        self.assertEqual(scan.status_code, 200)
        self.assertIn("scanned", scan.data)

    def test_knowledge_base_vote(self):
        emp_h = self._auth_headers("emp@test.io")
        res = self.client.post(f"/api/knowledge/{self.kb.id}/vote/", {"helpful": True}, format="json", **emp_h)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["helpful_count"], 1)

    def test_bulk_ticket_actions_and_permissions(self):
        t1 = Ticket.objects.create(title="VPN issue 1", description="Drops", requester=self.employee, category="Network", department=self.net_dept)
        t2 = Ticket.objects.create(title="VPN issue 2", description="Slow", requester=self.employee, category="Network", department=self.net_dept)

        emp_h = self._auth_headers("emp@test.io")
        forbidden = self.client.post(
            "/api/tickets/bulk-action/",
            {"ticket_ids": [t1.id], "action": "status", "value": "resolved"},
            format="json",
            **emp_h,
        )
        self.assertEqual(forbidden.status_code, 403)

        ag_h = self._auth_headers("agent@test.io")
        res = self.client.post(
            "/api/tickets/bulk-action/",
            {"ticket_ids": [t1.id, t2.id], "action": "priority", "value": "high"},
            format="json",
            **ag_h,
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["updated_count"], 2)
        t1.refresh_from_db()
        self.assertEqual(t1.priority, "high")

        # Support agent cannot bulk delete
        del_denied = self.client.post(
            "/api/tickets/bulk-action/",
            {"ticket_ids": [t1.id], "action": "delete"},
            format="json",
            **ag_h,
        )
        self.assertEqual(del_denied.status_code, 403)

        # Admin can bulk delete
        adm_h = self._auth_headers("admin@test.io")
        del_ok = self.client.post(
            "/api/tickets/bulk-action/",
            {"ticket_ids": [t1.id, t2.id], "action": "delete"},
            format="json",
            **adm_h,
        )
        self.assertEqual(del_ok.status_code, 200)
        self.assertEqual(Ticket.objects.filter(id__in=[t1.id, t2.id]).count(), 0)

    def test_asset_maintenance_and_admin_settings(self):
        ag_h = self._auth_headers("agent@test.io")
        mres = self.client.post(
            f"/api/assets/{self.asset.id}/maintenance/",
            {"title": "SSD Health Check", "description": "Passed SMART check", "cost": "0.00"},
            format="json",
            **ag_h,
        )
        self.assertEqual(mres.status_code, 201)

        adm_h = self._auth_headers("admin@test.io")
        sres = self.client.put(
            "/api/auth/settings/",
            {"key": "ai_triage", "value": {"enabled": True, "min_confidence_pct": 60}, "description": "AI rule"},
            format="json",
            **adm_h,
        )
        self.assertEqual(sres.status_code, 200)
        self.assertEqual(sres.data["value"]["min_confidence_pct"], 60)
