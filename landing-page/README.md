# My Voice v1.5 — Official Landing Page

A minimal, high-aesthetic, responsive landing page reverse-engineered from the Emergent AI preview (`https://speak-think.preview.emergentagent.com/`). Designed specifically for **My Voice v1.5 · Local-First Voice AI**.

---

## 🎨 Design System & Palette

- **Canvas Background**: Warm off-white `#FAFAFA` with subtle radial sage aura (`radial-gradient(circle at 75% 9%, #eef6f0 0, rgba(250,250,250,0) 23rem)`).
- **Core Ink**: `#111827` (deep dark charcoal for high readability).
- **Muted Gray**: `#687180` / `#9aa2aa`.
- **Soft Accent**: `#CFE8DC` / `#79B58B` (tactile mint/sage).
- **Typography**: 
  - Headings: `Outfit, sans-serif` + editorial serif italics (`Georgia, 'Times New Roman'`).
  - Body: `Plus Jakarta Sans, sans-serif`.
  - Badges, kickers, & telemetry: `DM Mono, monospace`.

---

## 📑 The 7 Sections

1. **Minimalist Top Navigation (`.navbar`)**:
   - Brand mark with microphone icon, "My Voice", and `v1.5` tag.
   - Smooth anchor links: *Features*, *How it works*, *The 4 modes*, *Install guide*.
   - Compact dark pill button: `Download APK ↓`.
   - Responsive hamburger toggle for mobile devices.

2. **Hero Section (`.hero`)**:
   - Status badge: `● SIMPLICITY IN DICTATION · LOCAL-FIRST VOICE AI`.
   - Editorial headline: **"Think out loud. Let AI structure the rest."**
   - Subtitle & direct Android APK download CTA (`28 MB · Android 8.0+`).
   - Interactive hero preview card:
     - Real-time animated audio waveform (`.waveform`).
     - Live recording metadata (`00:14`).
     - Raw memo vs. Structured quick clean note preview.
     - Floating glass badge: *"Private by design · Your notes stay yours"*.

3. **Metrics Bar (`.metrics`)**:
   - **145 WPM** — *3.6× faster than typing on your phone*.
   - **3 free notes** — *Try dictation in Guest Mode*.
   - **100%** — *Of saved notes stay readable offline*.

4. **The Thought → Note Pipeline (`#modes`)**:
   - **01 Quick Clean**: Strips filler words while keeping original voice intact (`+ Less noise`, `+ Same voice`).
   - **02 Action Items**: Detects deadlines, to-dos, owners, and priorities (`+ Deadlines`, `+ Priorities`).
   - **03 Meeting Notes**: Transcribes discussions into attendees, decisions, and clear next steps (`+ Decisions`, `+ Next steps`).
   - **04 Learning Synthesis**: Distills podcasts and lectures into actionable concepts (`+ Key concepts`, `+ Summaries`).

5. **Desktop QR Code & Phone Install Guide (`#install`)**:
   - **QR Code Card**: Scan directly from desktop with phone camera to download APK.
   - **3 Simple Installation Steps**:
     1. *Download*: Tap the Download APK button.
     2. *Confirm*: Tap "Download anyway" when Android prompts.
     3. *Install*: Open the file and tap Install.

6. **Interactive FAQ Accordion (`#faq`)**:
   - **01 Is My Voice free?** (Includes Guest Mode 3 free notes details).
   - **02 Why download an APK instead of using the Play Store?** (Direct early preview access without store delays or ads).
   - **03 Is my voice data private?** (Cloud transcription through our server and Groq; notes stored on the phone and optionally synced).

7. **Final CTA & Minimalist Footer (`.final-cta`, `.footer`)**:
   - *"Start dictating at the speed of thought."*
   - Direct download button with animated grid drift background.
   - Clean copyright footer with privacy note.
   - Fixed mobile sticky download bar (`.mobile-sticky`) for phone screens.

---

## 🔗 Integrated APK Download Links

- **Direct APK Archive**:
  `https://expo.dev/artifacts/eas/HBPRvztFZmGvwU04RmjcLpUJw7d5ZOwLLExvV1V_nE8.apk`
- **Expo Build Log / Verification**:
  `https://expo.dev/accounts/vinodhan/projects/my-voice/builds/4b88b209-0dd0-4b53-9009-9db7c3ded870`

---

## 🚀 How to Run / Preview Locally

You can open this static site in any browser directly or serve it with any web server:

```bash
# Option 1: Serve via NPX
npx serve "d:/Project/mcp app/landing-page"

# Option 2: Run with Python
python -m http.server 8080 --directory "d:/Project/mcp app/landing-page"

# Option 3: Double-click index.html directly in File Explorer
```
