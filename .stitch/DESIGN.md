# Recipe Smart Design System Specification

## 1. Aesthetic Direction & Palette
- **Theme**: Dark Mode with Warm Vibrant Orange Accents & Clean White Typography.
- **Background Color**: `#0F172A` (Deep Slate Dark) / `#121212` (Rich Charcoal).
- **Surface & Cards**: `#1E293B` (Elevated Slate Card) with subtle border `#334155`.
- **Primary Accent**: `#FF6B00` (Warm Electric Orange) / `#F97316` (Vibrant Warm Sunset).
- **Secondary Accent**: `#22C55E` (Fresh Green for dietary tags/prep times).
- **Text Main**: `#FFFFFF` (Pure Crisp White).
- **Text Muted**: `#94A3B8` (Cool Grey).
- **Navigation Bar**: `#0F172A` with `#FF6B00` active icon state and glow.

## 2. Typography & Structure
- **Font**: Inter / Modern Sans-Serif.
- **Headings**: Semi-bold to bold, clean line spacing.
- **Cards**: Soft rounded corners (`16px`), glassmorphism overlays, warm shadow glows.
- **Layout**: Mobile portrait (390px x 844px style), bottom sticky tab navigation bar with 4 tabs:
  1. Home (`index.html`)
  2. Ingredients (`ingredient-input.html`)
  3. Recipe (`recipe-result.html`)
  4. Saved (`saved-recipes.html`)

## 3. Design System Notes for Stitch Generation
```markdown
DESIGN SYSTEM SPECIFICATION:
- Theme: Dark background (#0F172A), Warm Orange accents (#FF6B00), Pure White typography (#FFFFFF).
- Card Container: Surface (#1E293B) with subtle border (#334155) and rounded corners (16px).
- Mobile App Layout: Top header with profile/branding, main scrollable content area, bottom fixed tab navigation bar.
- Navigation Tabs: Home (index.html), Ingredients (ingredient-input.html), Recipe Result (recipe-result.html), Saved Recipes (saved-recipes.html).
```
