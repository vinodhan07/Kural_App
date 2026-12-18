# Design: KURAL Android 14 Mic Overlay Guard & Supabase Core Persistence

## 1. Android 14+ Mic Overlay Guard
- **Client (`ReactNative/src/components/SettingsModal.tsx`):**
  - Inside `handleToggleFloatingBubble(true)`, when `isNativeOverlaySupported()` is true:
    1. Call `requestRecordingPermissionsAsync()` from `expo-audio`. If `!granted`, alert the user and return without calling `startAndroidOverlay()`.
    2. Check `canDrawAndroidOverlays()`. If false, show the existing *"Display Over Other Apps"* prompt opening Android settings.
    3. Only when both permissions are granted, call `startAndroidOverlay()`.
- **Native Service (`ReactNative/plugins/withKuralFloatingOverlay.js`):**
  - Inside `KuralOverlayService.onCreate()`, check:
    - `ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED`
    - `Settings.canDrawOverlays(this)`
  - If either is missing, call `stopSelf()` and return **before** `startForegroundNotification()`.

## 2. Supabase Core Persistence (`backend/src/`)
- **Helper (`shouldUseSupabaseCore()`):** `isSupabaseConfigured() && env.NODE_ENV !== "test"`.
- **Auth (`backend/src/services/authService.ts`):**
  - Route `upsertUser`, `updateUserDisplayName`, `getUserStats`, `issueRefreshToken`, `rotateRefreshToken`, `revokeRefreshToken`, `generateEmailOtp`, `verifyEmailOtp` to Supabase `public.users`, `public.refresh_tokens`, `public.otp_codes` when `shouldUseSupabaseCore()` is true; otherwise keep existing LibSQL queries.
- **Usage & Feedback (`backend/src/observability/tracer.ts`, `backend/src/routes/usage.ts`, `backend/src/routes/feedback.ts`):**
  - Route `usage_events` inserts/queries and `feedback_submissions` inserts to Supabase when `shouldUseSupabaseCore()` is true.
