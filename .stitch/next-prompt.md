---
page: saved-recipes
---
Create a high-fidelity mobile app screen for "Recipe Smart - Saved Recipes Grid".
Target device: mobile (portrait ~390px-430px wide).

Visual styling & Design tokens:
- Background: #0F172A (Deep Slate Dark mode).
- Cards / Containers: #1E293B with subtle border (#334155) and rounded-2xl (16px).
- Primary accents: #FF6B00 (Warm vibrant orange) with glow highlights.
- Text: Pure crisp white #FFFFFF for headings and recipe titles, #94A3B8 for details.

Key Features & Layout:
1. Top Bar / Header:
   - Header title: "Saved Recipes" with subtitle "12 recipes in your cookbook".
   - Right utility buttons: Search inside saved recipes icon + Layout toggle grid/list icon.
2. Category Filter Pills (horizontal scroll under header):
   - Active: "All Saved (12)" in warm orange fill (#FF6B00) with white text.
   - Other pills: ⏱️ Quick Dinner (5), 🥑 High Protein (4), 🍝 Italian (3), 🥗 Keto (2).
3. Saved Recipes Grid (2-column mobile layout):
   - Grid Card 1: "Creamy Tuscan Garlic Chicken"
     - Image, 20 mins | ★ 4.9, warm orange saved bookmark ribbon badge, 420 kcal, quick view button.
   - Grid Card 2: "Spicy Honey Glazed Salmon"
     - Image, 15 mins | ★ 4.8, orange heart active badge, 380 kcal.
   - Grid Card 3: "Avocado Pesto Cream Pasta"
     - Image, 12 mins | ★ 4.7, 450 kcal.
   - Grid Card 4: "Slow Cooker Smoky Beef Tacos"
     - Image, 25 mins | ★ 4.9, 520 kcal.
   - Grid Card 5: "Mediterranean Quinoa Salad Bowl"
     - Image, 10 mins | ★ 4.6, 310 kcal.
   - Grid Card 6: "Classic Japanese Tonkotsu Ramen"
     - Image, 30 mins | ★ 4.9, 610 kcal.
4. Quick Action Floating Button:
   - Floating Action Button (FAB) on bottom right: "+ New Collection" in warm orange (#FF6B00) with white plus icon.
5. Bottom Tab Bar (Fixed Navigation):
   - Fixed to bottom with frosted glass backdrop (#0F172A/95).
   - 4 tabs:
     - Tab 1: "Home" (index.html)
     - Tab 2: "Ingredients" (ingredient-input.html)
     - Tab 3: "Recipe" (recipe-result.html)
     - Tab 4: "Saved" (saved-recipes.html) - ACTIVE (Orange #FF6B00 highlight)

DESIGN SYSTEM SPECIFICATION:
- Theme: Dark background (#0F172A), Warm Orange accents (#FF6B00), Pure White typography (#FFFFFF).
- Card Container: Surface (#1E293B) with subtle border (#334155) and rounded corners (16px).
- Mobile App Layout: Top header with profile/branding, main scrollable content area, bottom fixed tab navigation bar.
