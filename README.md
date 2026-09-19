# Recipe Smart — AI Culinary Assistant

**Recipe Smart** is a multi-platform smart cooking assistant application. Users can discover recipes by category, search by keywords, input available fridge ingredients to dynamically generate matching recipes, follow step-by-step cooking instructions, and save their favorite recipes into a personal cookbook.

The project is structured as an aligned **monorepo** featuring a **React + TypeScript Web App**, a **Node.js + Express TypeScript REST API**, and a **Flutter Mobile App**.

---

## 📁 Repository Structure

```text
mcp-app/
├── backend/                  # Node.js + Express + TypeScript REST API (Port 5000)
│   ├── src/
│   │   ├── server.ts         # Express server entrypoint
│   │   ├── data/
│   │   │   └── recipesData.ts # Typed recipe dataset & models
│   │   └── routes/
│   │       └── recipes.ts    # REST endpoints (/api/recipes, /api/generate-recipe, /api/saved)
│   ├── package.json
│   └── tsconfig.json
├── frontend/                 # React + TypeScript + Vite + Tailwind CSS (Port 3000)
│   ├── src/
│   │   ├── main.tsx
│   │   ├── App.tsx           # Tab router & state management
│   │   ├── components/
│   │   │   ├── Header.tsx    # Header app bar & notifications
│   │   │   └── BottomNav.tsx # Sticky bottom navigation bar
│   │   ├── pages/
│   │   │   ├── HomePage.tsx            # Search, categories, featured & trending grid
│   │   │   ├── IngredientInputPage.tsx # Ingredient tags, pantry shortcuts, generate CTA
│   │   │   ├── RecipeResultPage.tsx    # Recipe hero, checklist & cooking steps
│   │   │   └── SavedRecipesPage.tsx    # Personal cookbook grid & category filters
│   │   └── services/
│   │       └── api.ts        # Typed REST API client (http://localhost:5000/api)
│   ├── index.html
│   ├── vite.config.ts
│   └── package.json
├── flutter_app/              # Flutter + Dart Mobile Application (Port 8081)
│   ├── lib/
│   │   ├── main.dart         # Flutter MaterialApp entry & bottom navigation bar
│   │   ├── theme.dart        # Custom dark theme (Slate #0F172A + Warm Orange #FF6B00)
│   │   ├── services/
│   │   │   └── recipe_api.dart # REST API service for Flutter
│   │   └── screens/
│   │       ├── home_screen.dart
│   │       ├── ingredient_input_screen.dart
│   │       ├── recipe_result_screen.dart
│   │       └── saved_recipes_screen.dart
│   └── pubspec.yaml
└── .stitch/                  # Stitch Design System Specifications & Sitemap
```

---

## 🛠️ Prerequisites

Make sure you have the following installed on your machine:
- **Node.js** (v18.0 or higher) & **npm**
- **Flutter SDK** (v3.20 or higher) & **Dart SDK**
- **Git**

---

## 🚀 How to Run the Application

### 1. Start the Backend API (Port 5000)

Open a terminal window and run:

```bash
cd backend
npm install
npm run dev
```

> **API Base URL**: `http://localhost:5000/api`

---

### 2. Start the React + TypeScript Web Frontend (Port 3000)

Open a second terminal window and run:

```bash
cd frontend
npm install
npm run dev
```

> **Web App URL**: `http://localhost:3000`

---

### 3. Start the Flutter Mobile Application (Port 8081)

Open a third terminal window and run:

```bash
cd flutter_app
flutter pub get
flutter run -d chrome --web-port 8081
```

> **Flutter App URL**: `http://localhost:8081`

---

## 📡 REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/recipes` | Fetch all recipes (supports `?category=` and `?search=`) |
| `GET` | `/api/recipes/:id` | Fetch details for a specific recipe |
| `POST` | `/api/generate-recipe` | Generate a recipe match from input ingredients array |
| `GET` | `/api/saved` | Fetch all bookmarked recipes in user's cookbook |
| `POST` | `/api/saved/:id` | Toggle save/bookmark status for a recipe |

---

## 📤 How to Push to GitHub

To push this repository to GitHub, follow these simple steps in your terminal:

```bash
# 1. Check current status
git status

# 2. Add all clean files
git add .

# 3. Create a commit
git commit -m "feat: Recipe Smart monorepo with React, Node.js API, and Flutter app"

# 4. Link your remote GitHub repository (replace URL with your GitHub repo URL)
git remote add origin https://github.com/YOUR_USERNAME/recipe-smart.git

# 5. Push to GitHub
git branch -M main
git push -u origin main
```

---

## 🎨 Design System

- **Primary Background**: `#0F172A` (Deep Slate Dark Mode)
- **Container Surfaces**: `#1E293B` with `#334155` border & `16px` rounded corners
- **Primary Brand Accent**: `#FF6B00` (Warm Electric Orange)
- **Secondary Accent**: `#FFA24C` (Warm Amber Sunset)
- **Typography**: Plus Jakarta Sans / Inter font family with crisp white (`#FFFFFF`) titles and cool slate (`#94A3B8`) muted copy.
