# Implementation Tasks

## 1. Android 14+ Mic Overlay Guard
- [x] 1.1 Update `KuralOverlayService.kt` template in `ReactNative/plugins/withKuralFloatingOverlay.js` to verify `RECORD_AUDIO` and `canDrawOverlays` before calling `startForeground()`
- [x] 1.2 Update `handleToggleFloatingBubble` in `ReactNative/src/components/SettingsModal.tsx` to verify/request `requestRecordingPermissionsAsync()` before `startAndroidOverlay()`

## 2. Supabase Core Persistence
- [x] 2.1 Add Supabase persistence branch in `backend/src/services/authService.ts` for `users`, `refresh_tokens`, and `otp_codes` when `isSupabaseConfigured() && env.NODE_ENV !== "test"`
- [x] 2.2 Add Supabase persistence branch in `backend/src/observability/tracer.ts` and `backend/src/routes/usage.ts` for `usage_events`
- [x] 2.3 Add Supabase persistence branch in `backend/src/routes/feedback.ts` for `feedback_submissions`

## 3. Verification
- [x] 3.1 Run `npm run lint` and `npm run type-check` in `ReactNative/`
- [x] 3.2 Run `npm run type-check`, `npm run build`, `npm test`, and `tests/adversarial.test.ts` in `backend/`
