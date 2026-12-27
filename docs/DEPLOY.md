# Deployment Guide (L05, L06, L09)

## Environment Matrix

| Environment | Purpose | Backend Host | Database | Keys |
| :--- | :--- | :--- | :--- | :--- |
| **Local** | Development & `LLM_FAKE=1` testing | `localhost:5000` / Docker Compose | Local SQLite (`file:./data/myvoice.db`) | `.env` (gitignored) |
| **Preview** | PR & EAS preview builds | Render Starter / Staging | Separate Turso/LibSQL preview DB | Staging `GROQ_API_KEY` & `JWT_SECRET` |
| **Production** | Live mobile & web users | Render (`render.yaml`) | Dedicated Turso/LibSQL prod DB | Production `GROQ_API_KEY` & rotated `JWT_SECRET` |

## Region & Budget Alerts
- **Primary Region:** `singapore` / `oregon` (co-located with Turso primary and Groq API).
- **Provider Spend Caps:** Set hard monthly spend caps and 80% alert emails in the Groq Cloud console before launch.

## Local Run (Docker Compose)
```bash
cp .env.example .env
docker compose up --build
```

## Database Migrations
Run new files in `backend/supabase/migrations/` in the Supabase SQL Editor **before** deploying the backend. `003_notes_server_updated_at.sql` is required for cloud sync; it is safe to run more than once and works with the previous backend version.

## Rollback Steps
1. In Render dashboard, select the previous healthy deployment and click **Rollback**.
2. Verify `GET /api/ready` returns `200 OK` with `{"status":"ready","checks":{"database":"ok"}}`.

## Smoke Test
```bash
curl -f http://localhost:5000/api/health
curl -f http://localhost:5000/api/ready
```
