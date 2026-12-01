# Security Architecture (L04, L08)

## Defense-in-Depth Controls
1. **Authentication & Token Hygiene (L04):**
   - Short-lived JWT access tokens (15m) + rotating 30-day refresh tokens stored as SHA-256 hashes in `refresh_tokens`.
   - Refresh token reuse triggers automatic revocation of all active sessions for that user.
   - `role` and `plan` are derived strictly from the `users` table on the server, never from request bodies.
2. **Ownership Scoping (L08):**
   - All user-owned queries (`jobs`, `usage_events`, `response_cache`) are parameterized and scoped by `user_id`.
   - Cross-user resource lookups (e.g. `GET /api/v1/jobs/:id`) return `404 Not Found` to avoid leaking resource existence.
3. **Prompt Injection Guard (L08):**
   - `backend/src/security/injectionGuard.ts` scans incoming transcripts for instruction-override and delimiter-escape patterns.
   - Untrusted user speech is wrapped in `<untrusted_transcript>` delimiters in `voiceAgent.v1.ts`.
4. **Transport & Browser Headers (L08):**
   - Responses include `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection`, `Referrer-Policy`, and `Strict-Transport-Security` (in production).
   - `CORS_ORIGIN` enforces an explicit allowlist in production.
