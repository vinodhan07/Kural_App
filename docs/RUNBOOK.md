# Availability & Recovery Runbook (L13)

## Service Targets
- **Availability Target:** 99.5%
- **RPO (Recovery Point Objective):** 24 hours (nightly backup via `.github/workflows/backup.yml` or Turso PITR)
- **RTO (Recovery Time Objective):** < 30 minutes

## Playbook 1: Emergency Maintenance Mode
Set `MAINTENANCE_MODE` in environment variables and restart/redeploy:
- `MAINTENANCE_MODE=read_only`: Blocks `POST/PUT/PATCH/DELETE` with `503` + `Retry-After: 300`; allows `GET` and health probes.
- `MAINTENANCE_MODE=down`: Returns `503` + `Retry-After: 300` for all non-health endpoints.
- `MAINTENANCE_MODE=off`: Normal operation.

## Playbook 2: AI Provider Outage
1. Verify `fallbackUsed` in `usage_events` logs.
2. Gateway automatically falls back across `CANDIDATE_MODELS` and degrades to returning raw cleaned text if all models fail.
3. For local/CI testing without provider access, set `LLM_FAKE=1`.

## Playbook 3: Database Backup & Restore
- **Manual Backup:** `node scripts/backup/backup-db.mjs`
- **Restore (Local SQLite):** Stop backend, copy latest `.db` snapshot from `backups/` to `backend/data/myvoice.db`, and start backend. Verify `/api/ready` returns `200`.
