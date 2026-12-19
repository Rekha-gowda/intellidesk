import random
from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.accounts.models import AuditLog, Department, Notification, SystemSetting, User
from apps.ai_engine.classifier import predict_ticket, train_models
from apps.assets.models import Asset, AssetMaintenanceLog
from apps.knowledge.models import KnowledgeArticle
from apps.tickets.models import SLAPolicy, Ticket, TicketActivity, TicketComment


class Command(BaseCommand):
    help = "Seed IntelliDesk with realistic enterprise IT service management data and train ML models."

    def handle(self, *args, **options):
        if User.objects.filter(email="admin@intellidesk.io").exists():
            self.stdout.write(self.style.WARNING("IntelliDesk sample data already exists. Skipping seed."))
            return

        now = timezone.now()
        today = now.date()

        self.stdout.write("Creating departments...")
        dept_defs = [
            ("Network Support", "NET", "Wi-Fi, VPN, DNS, firewall & branch connectivity", "network@intellidesk.io", "#0ea5e9", True),
            ("Hardware & Endpoints", "HW", "Laptops, desktops, docks, printers & repairs", "hardware@intellidesk.io", "#f59e0b", True),
            ("Software Support", "SW", "App installations, licenses, crashes & OS updates", "software@intellidesk.io", "#6366f1", True),
            ("Access & Security", "SEC", "SSO, MFA, phishing response, IAM & endpoint DLP", "security@intellidesk.io", "#ef4444", True),
            ("Email & Collaboration", "COL", "Outlook, Slack, Teams, Zoom & shared drives", "collab@intellidesk.io", "#10b981", True),
            ("Cloud & DevOps", "OPS", "AWS, Kubernetes, CI/CD, databases & monitoring", "devops@intellidesk.io", "#8b5cf6", True),
            ("Finance & Operations", "FIN", "Corporate finance and billing operations", "finance@intellidesk.io", "#64748b", False),
            ("Human Resources", "HR", "Talent, onboarding and people operations", "hr@intellidesk.io", "#ec4899", False),
        ]
        depts = {}
        for name, code, desc, email, color, is_sup in dept_defs:
            d, _ = Department.objects.get_or_create(
                code=code,
                defaults={
                    "name": name,
                    "description": desc,
                    "email": email,
                    "color": color,
                    "is_support_team": is_sup,
                },
            )
            depts[code] = d

        self.stdout.write("Creating enterprise users across all 4 roles...")
        admin = User.objects.create_superuser(
            username="rekha",
            email="admin@intellidesk.io",
            password="Admin@123",
            first_name="Rekha",
            last_name="Gowda",
            role=User.Role.ADMIN,
            department=depts["OPS"],
            job_title="Lead Engineer & Platform Admin",
            location="HQ - Executive Suite",
            availability="online",
            avatar_color="#4f46e5",
            skills=["Full Stack", "Python", "React", "ML Systems", "Security"],
            max_concurrent_tickets=15,
        )

        manager = User.objects.create_user(
            username="manager",
            email="manager@intellidesk.io",
            password="Manager@123",
            first_name="Divya",
            last_name="Menon",
            role=User.Role.MANAGER,
            department=depts["SW"],
            job_title="IT Service Operations Manager",
            location="HQ - Floor 4",
            availability="online",
            avatar_color="#0ea5e9",
            skills=["SLA Governance", "ITIL v4", "Team Ops", "Analytics"],
            max_concurrent_tickets=12,
        )

        agents_data = [
            ("support", "support@intellidesk.io", "Support@123", "Rohan", "Sharma", "NET", "Senior Network Engineer", "online", "#0284c7", ["VPN", "Cisco", "Wi-Fi 6", "DNS", "Firewall"], 8),
            ("priya", "priya.nair@intellidesk.io", "Support@123", "Priya", "Nair", "SEC", "Cybersecurity Analyst", "online", "#e11d48", ["Okta SSO", "MFA", "SIEM", "Phishing", "IAM"], 8),
            ("marcus", "marcus.chen@intellidesk.io", "Support@123", "Marcus", "Chen", "HW", "Endpoint Hardware Specialist", "online", "#d97706", ["MacBook", "Dell XPS", "Printers", "Diagnostics"], 10),
            ("elena", "elena.rossi@intellidesk.io", "Support@123", "Elena", "Rossi", "SW", "Software Packaging Engineer", "busy", "#6366f1", ["Office 365", "Adobe CC", "ERP", "Windows 11"], 9),
            ("david", "david.kim@intellidesk.io", "Support@123", "David", "Kim", "OPS", "Cloud & DevOps SRE", "online", "#7c3aed", ["AWS", "Kubernetes", "Docker", "PostgreSQL", "CI/CD"], 7),
            ("sofia", "sofia.garcia@intellidesk.io", "Support@123", "Sofia", "Garcia", "COL", "Collaboration Systems Lead", "online", "#059669", ["Outlook", "Teams", "Slack", "Zoom", "SharePoint"], 9),
        ]
        agents = {}
        for uname, email, pwd, fn, ln, dcode, title, avail, color, skills, cap in agents_data:
            u = User.objects.create_user(
                username=uname,
                email=email,
                password=pwd,
                first_name=fn,
                last_name=ln,
                role=User.Role.IT_SUPPORT,
                department=depts[dcode],
                job_title=title,
                location="HQ - IT Command Floor",
                availability=avail,
                avatar_color=color,
                skills=skills,
                max_concurrent_tickets=cap,
            )
            agents[dcode] = u

        employees_data = [
            ("employee", "employee@intellidesk.io", "Employee@123", "Ananya", "Verma", "FIN", "Senior Financial Analyst", "#ec4899"),
            ("liam", "liam.oconnor@intellidesk.io", "Employee@123", "Liam", "O'Connor", "HR", "People Operations Partner", "#14b8a6"),
            ("zara", "zara.khan@intellidesk.io", "Employee@123", "Zara", "Khan", "FIN", "Procurement Coordinator", "#f97316"),
            ("noah", "noah.williams@intellidesk.io", "Employee@123", "Noah", "Williams", "SW", "Product Designer", "#8b5cf6"),
            ("lucas", "lucas.meyer@intellidesk.io", "Employee@123", "Lucas", "Meyer", "OPS", "Backend Developer", "#3b82f6"),
        ]
        employees = []
        for uname, email, pwd, fn, ln, dcode, title, color in employees_data:
            u = User.objects.create_user(
                username=uname,
                email=email,
                password=pwd,
                first_name=fn,
                last_name=ln,
                role=User.Role.EMPLOYEE,
                department=depts[dcode],
                job_title=title,
                location="HQ - Floor 3",
                availability="online",
                avatar_color=color,
            )
            employees.append(u)

        self.stdout.write("Creating SLA policies...")
        sla_defs = [
            ("critical", 15, 2, 70, "Company-wide outages, security breaches, production failures."),
            ("high", 30, 4, 75, "Severe disruption blocking key employee workflows or demos."),
            ("medium", 120, 12, 80, "Standard operational issues with available workarounds."),
            ("low", 240, 24, 85, "Routine software installs, access requests & minor queries."),
        ]
        for prio, resp_m, res_h, thresh, desc in sla_defs:
            SLAPolicy.objects.get_or_create(
                priority=prio,
                defaults={
                    "response_time_minutes": resp_m,
                    "resolution_time_hours": res_h,
                    "escalation_threshold_pct": thresh,
                    "description": desc,
                },
            )

        self.stdout.write("Creating Knowledge Base articles...")
        kb_data = [
            (
                "Wi-Fi Connected but No Internet Access — Quick Fix",
                "Network",
                "Step-by-step troubleshooting for DNS failures, captive portal loops, and DHCP lease drops on corporate Wi-Fi.",
                "### Overview\nWhen your laptop shows **Connected, No Internet**, the issue is typically caused by a stale DHCP lease, corrupted DNS cache, or an interrupted VPN split-tunnel.\n\n### Step-by-Step Resolution\n1. **Toggle Wi-Fi & Airplane Mode**: Disconnect from `Corp-Secure-5G`, wait 10 seconds, and reconnect.\n2. **Flush DNS Cache**:\n   - Windows: Run `ipconfig /flushdns` then `ipconfig /renew` in Command Prompt.\n   - macOS: Run `sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder`.\n3. **Verify VPN Status**: Disconnect GlobalProtect/OpenVPN if it is stuck in a *Reconnecting* loop.\n4. **Renew Network Certificate**: Open Company Portal and confirm your Wi-Fi profile is valid.\n\n> If other teammates on the same floor are affected, submit a **Critical** Network ticket immediately.",
                ["wifi", "internet", "dns", "dhcp", "network", "laptop"],
                True,
                3,
            ),
            (
                "Corporate VPN Disconnecting Frequently While Remote",
                "Network",
                "Resolve unstable VPN tunnels, MTU packet fragmentation, and MFA re-authentication timeouts.",
                "### Root Causes\nFrequent VPN drops are commonly caused by aggressive Wi-Fi roaming, mismatched UDP packet MTU sizes, or expired SSO sessions.\n\n### Recommended Fixes\n1. Switch VPN protocol from **UDP** to **TCP (Port 443)** in client preferences.\n2. Disable power-saving mode on your Wi-Fi network adapter.\n3. Clear cached credentials and re-authenticate via Okta Verify.\n4. Test connectivity on a wired Ethernet cable or mobile hotspot to isolate ISP packet loss.",
                ["vpn", "remote", "disconnect", "okta", "network"],
                True,
                4,
            ),
            (
                "Laptop Battery Draining Rapidly or Overheating",
                "Hardware",
                "Diagnose runaway background processes, check battery cycle health, and request replacement.",
                "### Quick Checks\n1. Open **Task Manager** (Windows) or **Activity Monitor** (macOS) and sort by Energy/CPU.\n2. Update BIOS/Firmware and graphics drivers via Company Software Center.\n3. Check battery health:\n   - Windows: `powercfg /batteryreport`\n   - macOS: System Settings → Battery → Health.\n4. If maximum capacity is below **75%** or the trackpad feels raised, stop charging immediately and open a **Hardware Replacement** ticket citing your Asset Tag.",
                ["battery", "overheating", "laptop", "hardware", "macbook"],
                False,
                3,
            ),
            (
                "External Monitor Flickering Through USB-C Docking Station",
                "Hardware",
                "Fix HDMI/DisplayPort handshake errors, dock power limits, and display refresh rate mismatches.",
                "### Troubleshooting Steps\n1. Unplug power from the USB-C docking station for **30 seconds** to discharge capacitors.\n2. Bypass the dock and test the HDMI/DP cable directly into your laptop.\n3. Lower external monitor refresh rate from 120Hz to **60Hz** inside Display Settings.\n4. Update the Thunderbolt/DisplayLink firmware driver.\n5. Inspect the dock cable for bent pins or loose strain relief.",
                ["monitor", "dock", "hdmi", "usb-c", "flicker", "hardware"],
                False,
                3,
            ),
            (
                "How to Request & Install Approved Enterprise Software",
                "Software",
                "Self-service installation guide for VS Code, Docker, Adobe CC, JetBrains, and Office 365 licenses.",
                "### Fast-Track Installation\n1. Launch **IntelliDesk Software Center** on your managed laptop.\n2. Search for pre-approved free developer tools (`VS Code`, `Node.js`, `Git`, `Postman`).\n3. For paid licenses (`Adobe Creative Cloud`, `PyCharm Pro`, `Figma`), submit a Software ticket with your **Manager's Cost Center**.\n4. Once approved, licenses are auto-provisioned within **2 business hours**.",
                ["install", "software", "license", "vscode", "adobe", "office"],
                True,
                2,
            ),
            (
                "Microsoft Excel Crashing on Large Workbooks",
                "Software",
                "Disable conflicting COM add-ins, repair Office 365 installation, and enable 64-bit memory mode.",
                "### Resolution Steps\n1. Start Excel in **Safe Mode** by holding `Ctrl` while launching.\n2. Navigate to *File → Options → Add-ins* and disable third-party COM add-ins.\n3. Turn off hardware graphics acceleration under *Advanced → Display*.\n4. Confirm you are running the **64-bit** edition of Excel for workbooks over 50MB.\n5. Run **Online Repair** from Windows Apps & Features if crashes continue.",
                ["excel", "crash", "office", "software", "pivot"],
                False,
                4,
            ),
            (
                "Locked Out of Okta SSO / Active Directory Account",
                "Access & Security",
                "Self-service unlock procedure after failed logins and how to escalate urgent lockouts.",
                "### Why Lockouts Happen\nAccounts lock automatically for 15 minutes after **5 consecutive failed attempts** to prevent brute-force attacks.\n\n### How to Regain Access\n1. Wait 15 minutes or click **Unlock Account** on the SSO login screen.\n2. Verify your phone clock is set to automatic time sync for MFA codes.\n3. If you recently changed your password, remove stale saved passwords from your **mobile mail app** and **Wi-Fi profile**—those often trigger repeat lockouts!",
                ["locked", "password", "sso", "okta", "mfa", "security"],
                True,
                2,
            ),
            (
                "Reporting Suspected Phishing Emails & Malicious Attachments",
                "Access & Security",
                "Immediate containment checklist if you received or accidentally clicked a suspicious email.",
                "### If You Received It (Did NOT Click)\n- Click **Report Phish** in the Outlook/Gmail toolbar.\n- Do **not** forward the email to coworkers.\n\n### If You Clicked a Link or Opened an Attachment\n1. **Disconnect from Wi-Fi/Ethernet immediately** to prevent lateral spread.\n2. Do NOT shut down the laptop so InfoSec can inspect live memory if needed.\n3. Call the Security Hotline or submit a **Critical Access & Security** ticket from your phone immediately.",
                ["phishing", "security", "ransomware", "malware", "email"],
                True,
                3,
            ),
            (
                "Outlook Not Receiving Emails or Stuck Syncing",
                "Email & Collaboration",
                "Fix offline mode, corrupted OST cache files, full mailbox quotas, and stalled Exchange sync.",
                "### Checklist\n1. Check the bottom status bar in Outlook — make sure **Work Offline** is toggled OFF.\n2. Sign in to **Outlook Web (OWA)** to confirm whether emails arrive in the cloud.\n3. Verify mailbox quota is below 95%.\n4. Recreate the local `.ost` cache file if desktop Outlook lags behind webmail.\n5. Update cached credentials under Windows Credential Manager.",
                ["outlook", "email", "sync", "mailbox", "exchange"],
                False,
                3,
            ),
            (
                "Microsoft Teams & Zoom Screen Sharing Issues",
                "Email & Collaboration",
                "Grant macOS/Windows screen capture permissions, reset GPU cache, and fix audio lag.",
                "### macOS Permission Reset\n1. Open **System Settings → Privacy & Security → Screen Recording**.\n2. Enable toggle for **Teams / Zoom** and restart the application.\n\n### Audio/Video Freeze Fix\n- Clear Teams cache folder and disable GPU hardware acceleration.\n- Switch to Ethernet or 5GHz Wi-Fi during large town-hall presentations.",
                ["teams", "zoom", "screen", "meeting", "video", "collaboration"],
                False,
                2,
            ),
            (
                "Kubernetes Pod CrashLoopBackOff — Triage Runbook",
                "Cloud & DevOps",
                "Rapid SRE triage checklist for failing container deployments, OOMKilled exits, and rollbacks.",
                "### Immediate Triage Commands\n```bash\nkubectl get pods -n production\nkubectl describe pod <pod-name> -n production\nkubectl logs <pod-name> -n production --previous\n```\n### Common Causes\n- **Exit Code 137 (OOMKilled)**: Increase memory limit in Helm chart.\n- **Missing Secret/Env Var**: Verify AWS Secrets Manager sync.\n- **Bad Release**: Execute `kubectl rollout undo deployment/<svc> -n production` immediately to restore SLA.",
                ["kubernetes", "docker", "devops", "crash", "outage", "cloud"],
                True,
                5,
            ),
            (
                "PostgreSQL Connection Pool Exhaustion & 502 Recovery",
                "Cloud & DevOps",
                "Diagnose idle-in-transaction locks, PgBouncer saturation, and emergency scale-up steps.",
                "### Diagnostic Queries\n```sql\nSELECT state, count(*) FROM pg_stat_activity GROUP BY state;\nSELECT pid, now() - query_start AS duration, query FROM pg_stat_activity WHERE state != 'idle' ORDER BY duration DESC;\n```\n### Mitigation\n1. Terminate runaway queries holding locks.\n2. Verify PgBouncer pool size matches worker concurrency.\n3. Check slow-query indexes before increasing RDS instance class.",
                ["postgresql", "database", "502", "rds", "devops", "cloud"],
                False,
                4,
            ),
        ]
        for title, cat, summary, content, tags, featured, rt in kb_data:
            KnowledgeArticle.objects.create(
                title=title,
                category=cat,
                summary=summary,
                content=content,
                tags=tags,
                author=agents.get("SW") if cat == "Software" else manager,
                is_featured=featured,
                read_time_minutes=rt,
                views_count=random.randint(42, 680),
                helpful_count=random.randint(14, 145),
                not_helpful_count=random.randint(0, 8),
            )

        self.stdout.write("Creating IT Assets & Licenses...")
        assets_data = [
            ("AST-LAP-101", "MacBook Pro 16\" M3 Max", "laptop", "Apple", "MK183LL/A", "C02ZM1A2MD6T", "assigned", employees[0], "FIN", "HQ - Floor 3", today - timedelta(days=240), 3499, today + timedelta(days=490), "36GB RAM • 1TB SSD • macOS 15"),
            ("AST-LAP-102", "Dell XPS 15 9530", "laptop", "Dell", "XPS-9530-i7", "DL-88412-XP", "assigned", employees[1], "HR", "HQ - Floor 2", today - timedelta(days=420), 2199, today + timedelta(days=42), "32GB RAM • 1TB NVMe • Win 11 Pro"),
            ("AST-LAP-103", "Lenovo ThinkPad X1 Carbon", "laptop", "Lenovo", "Gen 11", "LN-77201-X1", "assigned", employees[2], "FIN", "HQ - Floor 3", today - timedelta(days=610), 1949, today + timedelta(days=19), "16GB RAM • 512GB SSD • Win 11 Pro"),
            ("AST-LAP-104", "MacBook Pro 14\" M3 Pro", "laptop", "Apple", "MRX33LL/A", "C02PN4B9MD6R", "assigned", employees[3], "SW", "HQ - Design Studio", today - timedelta(days=180), 2499, today + timedelta(days=550), "18GB RAM • 1TB SSD • macOS 15"),
            ("AST-LAP-105", "ThinkPad P16 Mobile Workstation", "laptop", "Lenovo", "P16-Gen2", "LN-99021-P16", "assigned", employees[4], "OPS", "HQ - Floor 5", today - timedelta(days=300), 2899, today + timedelta(days=430), "64GB RAM • 2TB SSD • Ubuntu 24.04"),
            ("AST-LAP-106", "Dell Latitude 7440", "laptop", "Dell", "LAT-7440", "DL-55410-LT", "available", None, "HW", "HQ - IT Vault", today - timedelta(days=90), 1650, today + timedelta(days=640), "16GB RAM • 512GB SSD • Spare Pool"),
            ("AST-LAP-107", "HP EliteBook 840 G9", "laptop", "HP", "EB-840-G9", "HP-33109-EB", "maintenance", None, "HW", "IT Repair Bench", today - timedelta(days=820), 1599, today - timedelta(days=35), "Battery swelling repair in progress"),
            ("AST-DSK-201", "Apple Mac Studio M2 Ultra", "desktop", "Apple", "MQH63LL/A", "C07ST2M2UL", "assigned", manager, "SW", "HQ - Floor 4", today - timedelta(days=200), 3999, today + timedelta(days=520), "64GB Unified • 2TB SSD"),
            ("AST-MON-301", "Dell UltraSharp 32\" 4K USB-C", "monitor", "Dell", "U3223QE", "CN-0Y9X-32", "assigned", employees[3], "SW", "HQ - Design Studio", today - timedelta(days=180), 899, today + timedelta(days=550), "IPS Black • 90W PD Hub"),
            ("AST-PRT-401", "HP LaserJet Enterprise M507", "printer", "HP", "M507dn", "HP-PR-2041", "assigned", None, "FIN", "HQ - Floor 2 Print Bay", today - timedelta(days=540), 749, today + timedelta(days=28), "45 ppm Duplex • VLAN 24"),
            ("AST-NET-501", "Cisco Catalyst 9300-48P Switch", "network", "Cisco", "C9300-48P", "FCW2314A0Z1", "assigned", agents["NET"], "NET", "HQ - MDF Rack A", today - timedelta(days=700), 6200, today + timedelta(days=360), "48-Port PoE+ • 10G Uplinks"),
            ("AST-NET-502", "Meraki MR56 Wi-Fi 6 AP (Floor 4)", "network", "Cisco Meraki", "MR56-HW", "Q2MD-9914-AB", "maintenance", agents["NET"], "NET", "HQ - Floor 4 Ceiling", today - timedelta(days=510), 1450, today + timedelta(days=220), "Intermittent channel interference"),
            ("AST-LIC-601", "Microsoft 365 E5 Enterprise", "license", "Microsoft", "M365-E5", "LIC-MS-E5-2026", "assigned", None, "COL", "Cloud Tenant", today - timedelta(days=150), 28500, today + timedelta(days=215), "Annual enterprise tenant subscription"),
            ("AST-LIC-602", "Adobe Creative Cloud All Apps", "license", "Adobe", "CC-TEAMS", "LIC-ADB-2026", "assigned", None, "SW", "Cloud Tenant", today - timedelta(days=310), 11200, today + timedelta(days=55), "Design & Marketing team seats"),
            ("AST-LIC-603", "JetBrains All Products Pack", "license", "JetBrains", "ALL-ENT", "LIC-JB-2026", "assigned", None, "OPS", "Cloud Tenant", today - timedelta(days=120), 6400, today + timedelta(days=245), "Engineering floating licenses"),
            ("AST-MOB-701", "iPhone 15 Pro (On-Call Device)", "mobile", "Apple", "MTQU3LL/A", "F2LZN441P", "assigned", agents["SEC"], "SEC", "Security Ops", today - timedelta(days=210), 1099, today + timedelta(days=155), "MDM Enrolled • eSIM Active"),
        ]
        assets = {}
        for tag, name, atype, brand, model, sn, st, owner, dcode, loc, pdate, cost, wexp, specs in assets_data:
            seat_total = 0
            seat_used = 0
            if tag == "AST-LIC-601":
                seat_total, seat_used = 500, 468
            elif tag == "AST-LIC-602":
                seat_total, seat_used = 40, 37
            elif tag == "AST-LIC-603":
                seat_total, seat_used = 60, 49
            a = Asset.objects.create(
                asset_tag=tag,
                name=name,
                asset_type=atype,
                brand=brand,
                model_name=model,
                serial_number=sn,
                status=st,
                assigned_to=owner,
                department=depts[dcode],
                location=loc,
                purchase_date=pdate,
                purchase_cost=cost,
                warranty_expiry=wexp,
                specs=specs,
                license_seats_total=seat_total,
                license_seats_used=seat_used,
            )
            assets[tag] = a

        AssetMaintenanceLog.objects.create(
            asset=assets["AST-LAP-107"],
            performed_by=agents["HW"],
            title="Battery Replacement & Thermal Paste Refresh",
            description="Replaced swollen lithium cell and cleaned cooling fans; awaiting QA burn-in test.",
            cost=185.00,
            performed_at=today - timedelta(days=2),
        )
        AssetMaintenanceLog.objects.create(
            asset=assets["AST-NET-502"],
            performed_by=agents["NET"],
            title="Firmware Upgrade & RF Channel Tuning",
            description="Upgraded Meraki firmware to MR 30.7 and pinned 5GHz non-overlapping channels.",
            cost=0.00,
            performed_at=today - timedelta(days=1),
        )

        self.stdout.write("Training Scikit-learn ML ticket classifier...")
        meta = train_models()
        self.stdout.write(
            self.style.SUCCESS(
                f"ML model ready! Category Acc: {meta['category_metrics']['accuracy']*100:.1f}%, Priority Acc: {meta['priority_metrics']['accuracy']*100:.1f}%"
            )
        )

        self.stdout.write("Creating realistic tickets with AI predictions, SLA timers & threads...")
        ticket_specs = [
            # Active urgent / SLA demo tickets
            ("My laptop is connected to Wi-Fi, but the internet is not working.", "Since arriving at the 3rd floor desk, macOS connects to Corp-Secure-5G with full signal but all browser tabs show DNS_PROBE_FINISHED_NO_INTERNET.", "open", "Network", "medium", employees[0], "NET", "AST-LAP-101", 3.5, None, False),
            ("Suspected phishing email with invoice attachment clicked by finance staff", "An employee accidentally clicked a link in an urgent spoofed wire-transfer PDF email. Workstation isolated temporarily.", "in_progress", "Access & Security", "critical", employees[2], "SEC", "AST-LAP-103", 2.8, None, True),
            ("Production Kubernetes cluster pods are crash looping after v4.2 release", "API gateway pods in prod-us-east are hitting Exit Code 137 OOMKilled and returning intermittent 502 errors.", "in_progress", "Cloud & DevOps", "critical", employees[4], "OPS", "AST-LAP-105", 1.1, None, False),
            ("Locked out of Okta SSO account before executive board presentation", "My password reset loop locked my Active Directory account after three MFA sync failures.", "open", "Access & Security", "high", employees[1], "SEC", "AST-LAP-102", 3.3, None, False),
            ("Laptop screen flickering & dock losing HDMI signal", "External 4K UltraSharp monitor drops video every 2 minutes through the USB-C docking station.", "in_progress", "Hardware", "medium", employees[3], "HW", "AST-MON-301", 9.6, None, False),
            ("Corporate VPN keeps disconnecting every five minutes", "Remote VPN tunnel drops during Zoom calls with finance auditors, forcing repeated MFA logins.", "open", "Network", "high", employees[0], "NET", "AST-LAP-101", 4.6, None, True),
            ("Outlook is not receiving new emails since 8 AM", "Desktop Outlook says Connected but inbox stopped syncing. Webmail still shows recent client messages.", "pending", "Email & Collaboration", "high", employees[2], "COL", None, 2.2, None, False),
            ("Install Docker Desktop, VS Code, and Node.js LTS on laptop", "Setting up local dev environment for upcoming analytics microservice sprint.", "open", "Software", "low", employees[4], "SW", "AST-LAP-105", 5.0, None, False),
            ("Floor 2 HP LaserJet printer jammed and toner low", "Financial quarterly report prints keep getting stuck in duplex tray 2.", "in_progress", "Hardware", "low", employees[0], "HW", "AST-PRT-401", 8.0, None, False),
            ("Adobe Creative Cloud license seat needed for new hire", "Please allocate 1 Adobe CC All Apps license under Design cost center.", "pending", "Software", "medium", employees[3], "SW", "AST-LIC-602", 6.0, None, False),
            ("Redis cache node eviction rate spiked on staging API", "API p95 latency jumped from 120ms to 1.8s due to maxmemory evictions.", "open", "Cloud & DevOps", "high", employees[4], "OPS", None, 1.5, None, False),
            ("Shared HR SharePoint folder returns 403 permission denied", "New onboarding coordinator cannot access offer letter templates folder.", "open", "Email & Collaboration", "medium", employees[1], "COL", None, 4.0, None, False),
            ("MacBook Pro battery drains in 40 minutes while unplugged", "Laptop fan spins continuously even with only Chrome and Slack open.", "open", "Hardware", "medium", employees[0], "HW", "AST-LAP-101", 10.2, None, False),
            ("Request badge door access to 5th floor engineering lab", "Need physical keycard access approved for hardware testing visits.", "open", "Access & Security", "low", employees[3], "SEC", None, 14.0, None, False),
            ("Zoom webinar host license needed for tomorrow town hall", "All-hands presentation expects 320 attendees and needs Q&A breakout enabled.", "in_progress", "Email & Collaboration", "high", employees[1], "COL", None, 0.9, None, False),

            # Resolved / Closed historical tickets across past 13 days for rich analytics
            ("Firewall blocking outbound staging webhook endpoint", "Added outbound allow rule for Stripe sandbox IP range on egress proxy.", "resolved", "Network", "high", employees[4], "NET", None, 28, 2.4, False),
            ("SSL certificate renewal for api.company.com", "Automated cert-manager renewal succeeded and verified TLS 1.3 chain.", "closed", "Cloud & DevOps", "critical", employees[4], "OPS", None, 32, 1.2, False),
            ("Excel crashing when opening Q4 pivot workbook", "Disabled conflicting legacy COM add-in and upgraded Office 365 to 64-bit.", "resolved", "Software", "medium", employees[0], "SW", "AST-LAP-101", 40, 4.5, False),
            ("Need MFA reset on new mobile phone", "Cleared old Okta Verify factor and enrolled new device via video verification.", "closed", "Access & Security", "high", employees[1], "SEC", None, 48, 0.8, False),
            ("Ethernet wall jack dead in Conference Room B", "Re-patched switch port Gi1/0/14 onto VLAN 12 inside MDF closet.", "resolved", "Network", "low", employees[2], "NET", "AST-NET-501", 56, 6.2, False),
            ("USB-C charger frayed and needs replacement", "Issued replacement 96W Apple charger from HQ IT Vault.", "closed", "Hardware", "high", employees[3], "HW", "AST-LAP-104", 72, 2.1, False),
            ("Add new hires to all-hands mailing list", "Updated Exchange dynamic distribution group membership.", "closed", "Email & Collaboration", "low", employees[1], "COL", None, 80, 3.0, False),
            ("Terraform state lock stuck in S3 backend", "Verified no active runner and safely released DynamoDB lock ID.", "resolved", "Cloud & DevOps", "high", employees[4], "OPS", None, 96, 1.9, False),
            ("Configure email alias for vendor-invoices mailbox", "Created alias and delegated read/send access to Finance group.", "closed", "Email & Collaboration", "low", employees[2], "COL", None, 108, 5.4, False),
            ("Windows update stuck at 78% on ThinkPad", "Cleared SoftwareDistribution cache and applied cumulative update manually.", "resolved", "Software", "high", employees[2], "SW", "AST-LAP-103", 120, 5.2, True),
            ("BitLocker recovery key needed after BIOS patch", "Verified employee identity and released recovery key from Intune vault.", "closed", "Access & Security", "high", employees[1], "SEC", "AST-LAP-102", 140, 0.6, False),
            ("Antivirus agent flagging internal Python build script", "Whitelisted signed CI workspace path after InfoSec hash scan.", "resolved", "Software", "high", employees[4], "SW", None, 160, 2.8, False),
            ("Branch office slow Wi-Fi speed during calls", "Rebalanced Meraki channel widths and upgraded firmware on AP.", "resolved", "Network", "medium", employees[0], "NET", "AST-NET-502", 180, 7.1, False),
            ("Laptop keyboard spacebar sticking", "Cleaned dust debris and replaced scissor switch cap on X1 Carbon.", "closed", "Hardware", "medium", employees[2], "HW", "AST-LAP-103", 200, 8.3, False),
            ("Create Slack channel for Q1 product launch", "Provisioned #launch-q1 with retention policy and guest restrictions.", "closed", "Email & Collaboration", "low", employees[3], "COL", None, 220, 1.4, False),
            ("Database nightly snapshot replication delayed", "Resized RDS IOPS burst balance and verified lag dropped to 0 seconds.", "resolved", "Cloud & DevOps", "medium", employees[4], "OPS", None, 240, 4.9, False),
            ("JetBrains PyCharm license renewal", "Renewed enterprise floating seat inside AST-LIC-603 pool.", "closed", "Software", "medium", employees[4], "SW", "AST-LIC-603", 260, 3.6, False),
            ("Suspicious login alert from unfamiliar IP", "Confirmed impossible travel alert, forced session revocation and MFA rotation.", "resolved", "Access & Security", "critical", employees[0], "SEC", None, 280, 1.1, False),
            ("Ergonomic mouse and wrist rest request", "Delivered Logitech MX Master 3S to Floor 3 desk.", "closed", "Hardware", "low", employees[3], "HW", None, 300, 9.0, False),
        ]

        created_tickets = []
        for idx, (title, desc, st, cat, prio, req, dcode, asset_tag, hours_ago, res_hours, breached_flag) in enumerate(ticket_specs):
            ai_res = predict_ticket(title, desc)
            created_ts = now - timedelta(hours=hours_ago)
            sla_hours = SLAPolicy.get_hours_for_priority(prio)
            sla_due = created_ts + timedelta(hours=sla_hours)
            resp_due = created_ts + timedelta(minutes=SLAPolicy.get_response_minutes_for_priority(prio))
            resolved_ts = (created_ts + timedelta(hours=res_hours)) if (st in ("resolved", "closed") and res_hours) else None

            assignee = agents.get(dcode)
            if idx == 7:
                assignee = None  # Keep one unassigned ticket to showcase auto-assign button!

            t = Ticket.objects.create(
                title=title,
                description=desc,
                category=cat,
                priority=prio,
                status=st,
                requester=req,
                assigned_to=assignee,
                department=depts[dcode],
                linked_asset=assets.get(asset_tag) if asset_tag else None,
                ai_predicted_category=ai_res["category"],
                ai_predicted_priority=ai_res["priority"],
                ai_confidence=ai_res["confidence"],
                ai_suggested_solution=ai_res["suggested_solution"],
                ai_keyword_drivers=ai_res["keyword_drivers"],
                ai_recommended_articles=ai_res["recommended_articles"],
                auto_assigned=assignee is not None,
                sla_due_at=sla_due,
                response_due_at=resp_due,
                first_responded_at=created_ts + timedelta(minutes=random.randint(8, 35)) if st != "open" else None,
                resolved_at=resolved_ts,
                closed_at=(resolved_ts + timedelta(hours=2)) if (st == "closed" and resolved_ts) else None,
                sla_breached=breached_flag,
                is_escalated=breached_flag,
                resolution_notes=("Issue verified resolved and confirmed with employee." if st in ("resolved", "closed") else ""),
                csat_rating=(random.choice([4, 5, 5, 5, 4]) if st in ("resolved", "closed") else None),
                csat_feedback=("Super fast response and clear guidance!" if st == "closed" and idx % 3 == 0 else ""),
            )
            # Backdate created_at accurately for realistic 14-day trend charts & SLA windows
            Ticket.objects.filter(pk=t.pk).update(created_at=created_ts)
            t.created_at = created_ts
            created_tickets.append(t)

            TicketActivity.objects.create(
                ticket=t,
                actor=req,
                event_type="created",
                description=f"Submitted by {req.full_name}. AI triaged as {ai_res['category']} / {ai_res['priority'].upper()} ({ai_res['confidence']}%).",
            )
            if assignee:
                TicketActivity.objects.create(
                    ticket=t,
                    actor=None,
                    event_type="assignment",
                    description=f"Auto-assigned to {assignee.full_name} ({depts[dcode].name}).",
                )

            if idx in (0, 1, 2, 3, 4):
                TicketComment.objects.create(
                    ticket=t,
                    author=req,
                    body="Adding extra context: this started right after the morning update. Appreciate quick help!",
                    is_internal=False,
                )
                if assignee:
                    TicketComment.objects.create(
                        ticket=t,
                        author=assignee,
                        body=f"Diagnostic check initiated. Checking logs and correlating with {cat} telemetry.",
                        is_internal=True,
                    )
                    TicketComment.objects.create(
                        ticket=t,
                        author=assignee,
                        body="Hi! I've picked up your ticket and started investigating right away. I'll share an update shortly.",
                        is_internal=False,
                    )

        self.stdout.write("Creating notifications, audit logs, and system settings...")
        Notification.objects.create(
            recipient=manager,
            title="SLA BREACH: INT-1002",
            message="Phishing incident ticket exceeded its 2h Critical SLA target and was auto-escalated.",
            level="danger",
            category="sla",
            link=f"/tickets?open={created_tickets[1].id}",
        )
        Notification.objects.create(
            recipient=manager,
            title="SLA Warning: INT-1001",
            message="Wi-Fi connectivity ticket is nearing its SLA target window.",
            level="warning",
            category="sla",
            link=f"/tickets?open={created_tickets[0].id}",
        )
        Notification.objects.create(
            recipient=admin,
            title="ML Classifier v1.2.0 Online",
            message=f"Scikit-learn triage model trained with {meta['category_metrics']['accuracy']*100:.1f}% category accuracy.",
            level="success",
            category="ai",
            link="/ai-studio",
        )
        Notification.objects.create(
            recipient=employees[0],
            title="Ticket Assigned: INT-1001",
            message="Rohan Sharma (Network Support) is assigned to your Wi-Fi issue.",
            level="info",
            category="ticket",
            link=f"/tickets?open={created_tickets[0].id}",
        )
        Notification.objects.create(
            recipient=agents["NET"],
            title="High Priority Escalation",
            message="Corporate VPN disconnect ticket INT-1006 has breached SLA.",
            level="danger",
            category="sla",
            link=f"/tickets?open={created_tickets[5].id}",
        )

        SystemSetting.objects.create(
            key="auto_assignment",
            value={"enabled": True, "strategy": "least_workload_department_first", "respect_availability": True},
            description="Automated ticket routing strategy for incoming support requests.",
        )
        SystemSetting.objects.create(
            key="ai_triage",
            value={"enabled": True, "auto_apply_category": True, "auto_apply_priority": True, "min_confidence_pct": 55},
            description="Machine learning ticket classification and KB suggestion behavior.",
        )
        SystemSetting.objects.create(
            key="sla_alerts",
            value={"warning_threshold_pct": 75, "auto_escalate_on_breach": True, "notify_managers": True},
            description="SLA deadline monitoring and escalation notification rules.",
        )
        SystemSetting.objects.create(
            key="organization",
            value={"name": "IntelliDesk Enterprise", "domain": "intellidesk.io", "support_email": "helpdesk@intellidesk.io", "employee_count": 500},
            description="Organization profile and branding metadata.",
        )

        AuditLog.record(admin, "SYSTEM_INITIALIZED", "System", "IntelliDesk seeded with enterprise demo dataset & ML pipeline v1.2.0.", "v1.2.0")
        AuditLog.record(manager, "SLA_SCAN_TRIGGERED", "SLA", "Automated SLA monitor flagged 2 breached and 3 at-risk tickets.", "")
        AuditLog.record(admin, "AI_MODEL_RETRAINED", "AIModel", f"Trained TF-IDF + LogisticRegression classifier ({meta['total_samples']} samples).", "v1.2.0")

        self.stdout.write(self.style.SUCCESS("IntelliDesk seed completed successfully!"))
