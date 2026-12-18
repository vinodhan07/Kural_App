# Delta Spec: Android Mic Overlay Permission Guard

## ADDED Requirements

### Requirement: Pre-flight Microphone and Overlay Permissions
The mobile app SHALL verify both `RECORD_AUDIO` and `SYSTEM_ALERT_WINDOW` permissions before starting `KuralOverlayService`.

#### Scenario: User enables Floating Transcriber Bubble without microphone permission
- **WHEN** the user toggles **Floating Transcriber Bubble** ON in Settings
- **AND** `RECORD_AUDIO` permission is not granted
- **THEN** the app SHALL request `RECORD_AUDIO` permission first
- **AND** if denied, SHALL keep the native foreground service stopped and inform the user instead of calling `startAndroidOverlay()`

#### Scenario: Native service defensive self-check on Android 14+
- **WHEN** `KuralOverlayService.onCreate()` executes on Android
- **AND** either `Settings.canDrawOverlays` is false or `RECORD_AUDIO` is not granted
- **THEN** the service SHALL call `stopSelf()` cleanly before `startForeground()` so no `SecurityException` is thrown
