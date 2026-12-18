# Delta Spec: Supabase Core Persistence

## ADDED Requirements

### Requirement: Persistent User, Auth, Usage, and Feedback Storage
When `isSupabaseConfigured()` is true and `NODE_ENV !== "test"`, `authService.ts`, `feedback.ts`, and `tracer.ts`/`usage.ts` SHALL persist and query `users`, `refresh_tokens`, `otp_codes`, `usage_events`, and `feedback_submissions` in Supabase PostgreSQL.

#### Scenario: Production user sign-in and token refresh across Render restarts
- **WHEN** a user signs in via Google or Email OTP on Render with Supabase configured
- **THEN** their `users` record and hashed `refresh_tokens` row SHALL be stored in Supabase `public.users` and `public.refresh_tokens`
- **AND** after a Render server restart, `/api/v1/auth/me` and `/api/v1/auth/refresh` SHALL continue succeeding

#### Scenario: Isolated test execution remains fast and offline
- **WHEN** automated tests run with `NODE_ENV=test`
- **THEN** the backend SHALL continue using local/in-memory LibSQL (`file:...`) so `layers.test.ts` and `adversarial.test.ts` require zero external network calls
