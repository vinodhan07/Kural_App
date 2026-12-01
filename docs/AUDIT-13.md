# 13-Layer Audit — My Voice AI App (Baseline)

**Project:** My Voice (Expo React Native + Express TypeScript + Landing Page)
**Baseline Status:** 2/13 layers PARTIAL · 11/13 layers FAIL

| # | Layer | Baseline Status | Top Findings (Prior to Remediation) |
| :--- | :--- | :---: | :--- |
| L01 | Frontend Foundations | PARTIAL | No `type-check` script; no silent 401 refresh or friendly 429 limit handling; no usage meter |
| L02 | APIs & Backend Logic | PARTIAL | No unified LLM gateway; no `LLM_FAKE=1` provider; prompts inline; no input length caps |
| L03 | Database & Storage | FAIL | `@libsql/client` installed but unused; no tables (`users`, `usage_events`, `refresh_tokens`, `jobs`), no migrations |
| L04 | Auth & Permissions | FAIL | In-memory `otpStore`; no `requireAuth` on `/api/v1/agent/*`; no refresh tokens; `google` trusts client `userProfile`; hardcoded JWT fallback |
| L05 | Hosting & Deployment | FAIL | No `Dockerfile`, `docker-compose.yml`, deploy configs, or `docs/DEPLOY.md` |
| L06 | Cloud & Compute | FAIL | Synchronous audio/AI work in HTTP request; no async job queue or `/api/v1/jobs/:id` |
| L07 | CI/CD & Version Control | FAIL | No `.github/workflows/ci.yml`; no unit tests for auth/limits/gateway/ownership; no `evals/` |
| L08 | Security & RLS | FAIL | `cors({ origin: "*" })`; no prompt-injection guard; no ownership scoping; no `docs/SECURITY.md` |
| L09 | Rate Limiting | FAIL | Only 30s OTP cooldown; no per-IP/per-plan rate limiter, daily quotas, `429 Retry-After`, or `/api/v1/usage/me` |
| L10 | Caching & CDN | FAIL | No versioned AI response cache or `Cache-Control: private, no-store` on user endpoints |
| L11 | Load Balancing & Scaling | FAIL | In-memory OTP state; no `/api/ready` readiness check; no `loadtest/` k6 script |
| L12 | Error Tracking & Logs | FAIL | Plain `console.log`; no `X-Request-ID`, JSON structured logging, PII redaction, LLM call tracer, or `docs/ALERTS.md` |
| L13 | Availability & Recovery | FAIL | No `docs/RUNBOOK.md`, maintenance mode, or backup scripts/workflows |
