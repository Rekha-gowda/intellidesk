# IntelliDesk — AI-Powered Enterprise Service Management Platform

**Author & Maintainer:** Rekha Gowda ([@Rekha-gowda](https://github.com/Rekha-gowda))

**IntelliDesk** is a full-stack enterprise IT Service Management (ITSM) platform built with **Python, Django REST Framework, React 18, Vite, Chart.js, Scikit-learn, JWT Auth, PostgreSQL, Redis/Celery, and Docker**.

Designed for a 500+ employee organization, IntelliDesk centralizes support tickets, ML-based ticket classification, workload-aware assignment, real-time SLA monitoring, IT asset & software license tracking, a semantic Knowledge Base, interactive analytics, and strict role-based access control (RBAC).

---

## Core Modules (All 10 Implemented)

| # | Module | Highlights |
|---|---|---|
| 1 | **Authentication & RBAC** | Custom PyJWT access/refresh tokens, server-side `token_version` revocation, registration, login, password recovery, and 4 backend-enforced roles |
| 2 | **Employee Portal** | Guided ticket submission, live status tracking, reply thread, assigned hardware view, CSAT 5-star ratings |
| 3 | **Ticket Management** | Table & **Drag-and-Drop Kanban Board** views, **Bulk Ticket Actions**, multi-filters, public replies vs **Internal Troubleshooting Notes**, closure notes, full activity timeline, CSV export |
| 4 | **AI Assistance (ML)** | **Scikit-learn TF-IDF + LogisticRegression** classifier predicts category, priority, department, confidence, explainable keyword drivers, and KB matches in real time |
| 5 | **Asset Management** | Track laptops, desktops, monitors, printers, network hardware & software license seat utilization, warranty alerts, full edit/lifecycle modal, and maintenance history logs |
| 6 | **Team Management** | Departments, specialist skills, availability status (`Online`/`Busy`/`Offline`), real-time workload meters powering auto-assignment |
| 7 | **SLA Monitoring** | Configurable resolution targets (**Critical 2h, High 4h, Medium 12h, Low 24h**), live ticking countdown timers, automatic breach escalation & Celery beat checks |
| 8 | **Knowledge Base & Visual Solutions** | Formatted Markdown guides, **Interactive SVG Troubleshooting Flowcharts**, **Chart.js Fix-Rate Graphs**, **Guided Video Walkthrough Player**, semantic search, and voting |
| 9 | **Analytics Dashboard** | Interactive **Chart.js** suite (14-day trend line, category doughnut, priority bar, department SLA compliance, agent workload) |
| 10 | **Admin Console** | User CRUD & role assignment, Department management, **live System Settings editor**, and Security Audit Logs |

---

## Demo Accounts (1-Click Switcher Built In)

| Role | Name | Email | Password |
|---|---|---|---|
| **Super Administrator** | Rekha Gowda | `admin@intellidesk.io` | `Admin@123` |
| **IT Manager** | Divya Menon | `manager@intellidesk.io` | `Manager@123` |
| **IT Support Agent** | Rohan Sharma | `support@intellidesk.io` | `Support@123` |
| **Employee** | Ananya Verma | `employee@intellidesk.io` | `Employee@123` |

---

## Quick Start (Local Development)

### 1. Run Backend & Seed Data
```bash
cd intellidesk/backend
python3 manage.py migrate
python3 manage.py seed_intellidesk
python3 manage.py runserver 0.0.0.0:8000
```

### 2. Build Frontend (or run Vite Dev Server)
```bash
cd intellidesk/frontend
npm install
npm run build        # Served directly by Django + WhiteNoise at http://127.0.0.1:8000
# OR for live HMR dev:
npm run dev          # Opens http://localhost:5173 with /api proxy to :8000
```

### 3. Run Automated Tests
```bash
cd intellidesk/backend
python3 manage.py test apps.tickets
```

---

## Docker Production Deployment (PostgreSQL + Redis + Celery)

```bash
cd intellidesk
docker-compose up --build
```
Starts `db` (PostgreSQL 16), `redis` (Redis 7), `web` (Gunicorn + Django + built React SPA), `celery-worker`, and `celery-beat` (automated SLA monitoring every 5 minutes).

---

## Key REST API Endpoints

- `POST /api/auth/register/`, `POST /api/auth/login/`, `POST /api/auth/refresh/`, `POST /api/auth/logout/`
- `POST /api/auth/password-reset/`, `POST /api/auth/password-reset/confirm/`, `POST /api/auth/change-password/`
- `GET/POST /api/tickets/`, `GET/PATCH/DELETE /api/tickets/<id>/`, `POST /api/tickets/<id>/comments/`
- `POST /api/tickets/<id>/auto-assign/`, `POST /api/tickets/<id>/rate/`, `GET /api/tickets/export/csv/`
- `GET/PUT /api/tickets/sla/policies/`, `POST /api/tickets/sla/scan/`
- `POST /api/ai/predict/`, `POST /api/ai/kb-search/`, `GET /api/ai/metrics/`, `POST /api/ai/retrain/`
- `GET/POST /api/assets/`, `GET/PATCH/DELETE /api/assets/<id>/`, `POST /api/assets/<id>/maintenance/`
- `GET/POST /api/knowledge/`, `GET/PATCH/DELETE /api/knowledge/<id>/`, `POST /api/knowledge/<id>/vote/`
- `GET /api/analytics/overview/`, `GET/POST /api/auth/users/`, `GET/POST /api/auth/departments/`, `GET /api/auth/audit-logs/`
