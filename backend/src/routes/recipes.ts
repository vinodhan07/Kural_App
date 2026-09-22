import { Router, Request, Response } from 'express';
import { initialRecipes, Recipe } from '../data/recipesData';
import { generateRecipeWithGroq } from '../services/groqService';

const router = Router();
let recipesStore: Recipe[] = [...initialRecipes];

// GET /api/recipes
router.get('/recipes', (req: Request, res: Response) => {
  const { category, search } = req.query;
  let result = [...recipesStore];

  if (category && category !== 'All Recipes' && category !== '🔥 All Recipes') {
    result = result.filter(
      (r) => r.category.toLowerCase() === String(category).toLowerCase()
    );
  }

  if (search) {
    const q = String(search).toLowerCase();
    result = result.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.ingredients.some((ing) => ing.name.toLowerCase().includes(q))
    );
  }

  res.json({ success: true, count: result.length, data: result });
});

// GET /api/recipes/:id
router.get('/recipes/:id', (req: Request, res: Response) => {
  const recipe = recipesStore.find((r) => r.id === req.params.id);
  if (!recipe) {
    return res.status(404).json({ success: false, message: 'Recipe not found' });
  }
  res.json({ success: true, data: recipe });
});

// POST /api/generate-recipe (AI Generated via Groq API Service - Qwen 27B)
router.post('/generate-recipe', async (req: Request, res: Response) => {
  const { ingredients } = req.body;
  if (!ingredients || !Array.isArray(ingredients) || ingredients.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Please provide an array of ingredients.'
    });
  }

  // Attempt AI generation with Groq Service
  const aiRecipe = await generateRecipeWithGroq(ingredients);

  if (aiRecipe) {
    recipesStore.unshift(aiRecipe);
    return res.json({
      success: true,
      data: aiRecipe,
      source: 'Groq API (Qwen 27B Model)'
    });
  }

  // Fallback to local matching engine if AI service fails or times out
  const userIngredients = ingredients.map((i: string) => i.toLowerCase());
  const scored = recipesStore.map((recipe) => {
    const recipeIngs = recipe.ingredients.map((i) => i.name.toLowerCase());
    let matchCount = 0;
    userIngredients.forEach((userIng) => {
      if (recipeIngs.some((rIng) => rIng.includes(userIng) || userIng.includes(rIng))) {
        matchCount++;
      }
    });

    const matchScore = Math.round((matchCount / Math.max(recipeIngs.length, 1)) * 100);
    return { ...recipe, matchScore };
  });

  scored.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));
  const bestMatch = scored[0] || recipesStore[0];
  res.json({
    success: true,
    data: bestMatch,
    source: 'Local Matching Engine'
  });
});

// GET /api/saved
router.get('/saved', (_req: Request, res: Response) => {
  const saved = recipesStore.filter((r) => r.isSaved);
  res.json({ success: true, count: saved.length, data: saved });
});

// POST /api/saved/:id
router.post('/saved/:id', (req: Request, res: Response) => {
  const recipe = recipesStore.find((r) => r.id === req.params.id);
  if (!recipe) {
    return res.status(404).json({ success: false, message: 'Recipe not found' });
  }

  recipe.isSaved = !recipe.isSaved;
  res.json({
    success: true,
    message: recipe.isSaved ? 'Recipe saved' : 'Recipe unsaved',
    isSaved: recipe.isSaved,
    data: recipe
  });
});

export default router;
