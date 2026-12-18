# Proposal: KURAL Android 14 Mic Overlay Guard & Supabase Core Persistence

## Why
1. **Android 14+ Mic Overlay Crash Prevention:** `KuralOverlayService` declares `android:foregroundServiceType="microphone"`. On Android 14+ (API 34+), calling `startForeground()` without `RECORD_AUDIO` already granted throws a `SecurityException`. Currently, `SettingsModal.tsx` checks `canDrawOverlays()` (`SYSTEM_ALERT_WINDOW`) before starting the overlay, but does not verify or request `RECORD_AUDIO` first.
2. **Eliminate Render Ephemeral SQLite Data Loss:** `notes` already syncs to Supabase PostgreSQL (`001_create_notes.sql`), while `users`, `refresh_tokens`, `otp_codes`, `usage_events`, and `feedback_submissions` still read/write via LibSQL (`./data/myvoice.db`) even though `002_create_core_tables.sql` defines their Supabase schema.

## What Changes
- **Android Overlay Permission Guard (`ReactNative/`):**
  - Check both `RECORD_AUDIO` (`requestRecordingPermissionsAsync`) and `SYSTEM_ALERT_WINDOW` (`canDrawAndroidOverlays`) before starting `KuralOverlayService`.
  - Add a defensive guard inside `KuralOverlayService.kt` (`ContextCompat.checkSelfPermission(..., RECORD_AUDIO)`) so the service stops cleanly instead of crashing if started without mic permission.
- **Supabase Core Persistence (`backend/`):**
  - Add a dual-mode persistence layer in `authService.ts`, `feedback.ts`, and `tracer.ts`/`usage.ts` that uses Supabase PostgreSQL when `isSupabaseConfigured() && env.NODE_ENV !== "test"`, and falls back to LibSQL in `NODE_ENV=test` or when Supabase is unconfigured.

## Capabilities
- `android-mic-overlay`: Safe permission gating (microphone + overlay) before starting the Android foreground overlay service.
- `supabase-core-persistence`: Persistent cloud storage for users, refresh tokens, OTP codes, usage events, and feedback submissions in Supabase.
