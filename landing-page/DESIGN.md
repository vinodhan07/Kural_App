# Design System: My Voice v1.5

## 1. Visual Theme & Atmosphere
A restrained, calm, editorial software interface designed for cognitive clarity. High-agency simplicity paired with perpetual, fluid micro-interactions. The atmosphere is tactile, quiet, and intelligent — like an architect's desk with an unhurried, local-first voice instrument.

- **Density:** Daily App Balanced (5/10)
- **Variance:** Offset Asymmetric (6/10)
- **Motion:** Fluid Kinetic Choreography (7/10)

---

## 2. Color Palette & Roles
- **Canvas White** (`#FAFAFA`) — Primary background surface with subtle radial aura
- **Pure Surface** (`#FFFFFF`) — High-elevation card containers & preview shells
- **Deep Charcoal Ink** (`#111827`) — Primary text, buttons, high-contrast headings
- **Muted Steel** (`#687180`) — Secondary descriptions, captions, body text
- **Whisper Border** (`#E6E8EC`) — 1px hairline structural dividers and card strokes
- **Tactile Sage Accent** (`#79B58B`) — Voice recording live indicators, active wave highlights, success checks
- **Soft Mint Mist** (`#CFE8DC`) — Card accents, subtle background glows, tags
- **Harmonic Slate** (`#9AACC2`) — Audio wave harmonics, tertiary frequency bars

*Rules: No pure black (#000000). No neon purple or gradient text on large headers. Single unified sage-slate palette throughout.*

---

## 3. Typography Rules
- **Display & Headlines:** `Outfit, sans-serif` — Track-tight (-0.065em), weight-driven hierarchy, clamp-scaled.
- **Editorial Emphasis:** Modern serif italics (`Georgia, 'Times New Roman'`) for selected verbs/prepositions in headlines (e.g. *the*, *made useful*, *single scan*).
- **Body & Controls:** `Plus Jakarta Sans, sans-serif` — Relaxed leading (1.6 to 1.7), max 65 characters per line.
- **Telemetry & Metadata:** `DM Mono, monospace` — Eyebrows, mode numbering, timer telemetry (`00:14`), WPM metrics.
- **Banned:** `Inter` font in premium headings, generic system fonts, uncalibrated serif in data dashboards.

---

## 4. Component Stylings
- **Buttons (`.download-button`):** Deep charcoal ink fill with subtle top-highlight (`inset 0 1px 0 rgba(255,255,255,0.18)`), diffused drop shadow (`0 10px 20px rgba(17,24,39,0.12)`). Tactile -2px lift on hover, -1px push on active.
- **Hero Preview Shell (`.preview-shell`):** 13px rounded corners, crisp 1px whisper border (`rgba(219,225,223,0.95)`), 70px diffused green-tinted shadow (`rgba(37,57,51,0.11)`). Perpetual float loop.
- **Fluid Waveform (`.waveform`):** 48 multi-harmonic audio spectrum bars. Hardware-accelerated `scaleY` transforms with staggered sine-wave delays. Active traveling playhead glow and live audio pulse.
- **Cards (`.mode-card`):** 8px clean borders, subtle hover elevation (`translateY(-5px)`), icon micro-rotation (`rotate(-12deg) scale(1.18)`).
- **FAQ Accordion (`.faq-item`):** Grid button with DM Mono numbering, bold question, and rotating SVG chevron. Single-expand focus.

---

## 5. Layout Principles
- Split-screen asymmetric Hero layout (50/50 desktop grid).
- Contained 1200px maximum page width with 32px safe gutters.
- Strict single-column mobile collapse below 680px with fixed bottom sticky action pill (`.mobile-sticky`).
- No overlapping elements; clear spatial separation.

---

## 6. Motion & Interaction
- **Spring Physics:** `cubic-bezier(0.2, 0.8, 0.2, 1)`.
- **Perpetual Micro-Interactions:**
  - Ambient breathing background orbs (`.orb-one`, `.orb-two`).
  - Dual-layer pulsing radar ring on recording dot (`.live-dot`).
  - Floating elevation on preview shell and security badges.
  - Interactive Voice memo player: plays audio waveform equalizer, ticks live timestamp, highlights transcription words sequentially, and triggers structured note completion.
- **Performance:** 100% hardware-accelerated transforms (`transform: scaleY()`, `translate3d()`, `opacity`). Zero layout recalculation thrash. Respects `prefers-reduced-motion`.

---

## 7. Anti-Patterns (Banned)
- ❌ No emojis anywhere.
- ❌ No `Inter` font in display hierarchy.
- ❌ No pure black (`#000000`).
- ❌ No neon purple glows or oversaturated cyan accents.
- ❌ No fabricated or false statistics.
- ❌ No generic "3 equal cards" layouts.
- ❌ No AI copywriting clichés ("Elevate", "Seamless", "Unleash", "Next-Gen").
- ❌ No layout thrashing (never animate `height`, `width`, `top`, `left`).
