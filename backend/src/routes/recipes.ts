import { Router, Request, Response } from 'express';
import { initialRecipes, Recipe } from '../data/recipesData';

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

// POST /api/generate-recipe
router.post('/generate-recipe', (req: Request, res: Response) => {
  const { ingredients } = req.body;
  if (!ingredients || !Array.isArray(ingredients) || ingredients.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Please provide an array of ingredients.'
    });
  }

  const userIngredients = ingredients.map((i: string) => i.toLowerCase());

  // Calculate match score for each recipe
  const scored = recipesStore.map((recipe) => {
    const recipeIngs = recipe.ingredients.map((i) => i.name.toLowerCase());
    let matchCount = 0;
    userIngredients.forEach((userIng) => {
      if (recipeIngs.some((rIng) => rIng.includes(userIng) || userIng.includes(rIng))) {
        matchCount++;
      }
    });

    const matchScore = Math.round((matchCount / recipeIngs.length) * 100);
    return { ...recipe, matchScore };
  });

  // Sort by highest match score
  scored.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));

  const bestMatch = scored[0] || recipesStore[0];
  res.json({
    success: true,
    data: bestMatch,
    matchingIngredientsCount: userIngredients.length,
    matchedScore: bestMatch.matchScore || 100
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
