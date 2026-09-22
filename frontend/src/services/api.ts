const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string) || 'http://localhost:5000/api';

export interface IngredientItem {
  name: string;
  emoji: string;
  amount: string;
}

export interface CookingStep {
  stepNumber: number;
  title: string;
  description: string;
  time: string;
}

export interface Recipe {
  id: string;
  title: string;
  category: string;
  prepTime: string;
  cookTime: string;
  totalTime: string;
  calories: string;
  rating: number;
  reviewsCount: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  image: string;
  isSaved?: boolean;
  matchScore?: number;
  ingredients: IngredientItem[];
  steps: CookingStep[];
}

export async function fetchRecipes(category?: string, search?: string): Promise<Recipe[]> {
  try {
    const params = new URLSearchParams();
    if (category) params.append('category', category);
    if (search) params.append('search', search);

    const res = await fetch(`${API_BASE_URL}/recipes?${params.toString()}`);
    const json = await res.json();
    return json.success ? json.data : [];
  } catch (err) {
    console.error('API Error fetching recipes:', err);
    return [];
  }
}

export async function generateRecipe(ingredients: string[]): Promise<Recipe | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/generate-recipe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ingredients }),
    });
    const json = await res.json();
    return json.success ? json.data : null;
  } catch (err) {
    console.error('API Error generating recipe:', err);
    return null;
  }
}

export async function fetchSavedRecipes(): Promise<Recipe[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/saved`);
    const json = await res.json();
    return json.success ? json.data : [];
  } catch (err) {
    console.error('API Error fetching saved recipes:', err);
    return [];
  }
}

export async function toggleSaveRecipe(id: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/saved/${id}`, { method: 'POST' });
    const json = await res.json();
    return json.success ? json.isSaved : false;
  } catch (err) {
    console.error('API Error toggling save recipe:', err);
    return false;
  }
}
