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

// POST /api/generate-recipe (AI Generated via Qwen 27B / Grok API)
router.post('/generate-recipe', async (req: Request, res: Response) => {
  const { ingredients } = req.body;
  if (!ingredients || !Array.isArray(ingredients) || ingredients.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Please provide an array of ingredients.'
    });
  }

  const GROK_API_KEY = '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';
  const MODEL_NAME = 'qwen/qwen3.8-27b';

  try {
    const prompt = `You are an expert chef AI. Given these available ingredients: ${ingredients.join(', ')}. 
Create a unique, delicious, real recipe using these ingredients plus essential pantry staples (oil, salt, pepper, spices).
Respond STRICTLY with a valid JSON object in this format without markdown code fences:
{
  "title": "Recipe Title",
  "category": "Main Course",
  "prepTime": "10 mins",
  "cookTime": "15 mins",
  "totalTime": "25 mins",
  "servings": "2 servings",
  "calories": "420 kcal",
  "difficulty": "Easy",
  "ingredients": [
    { "name": "Chicken Breast", "amount": "300g, sliced", "emoji": "🍗" },
    { "name": "Garlic", "amount": "3 cloves, minced", "emoji": "🧄" }
  ],
  "steps": [
    {
      "stepNumber": 1,
      "title": "Prep Ingredients",
      "description": "Clean and slice chicken breast. Mince garlic and prepare pan.",
      "time": "5 mins"
    },
    {
      "stepNumber": 2,
      "title": "Cook & Season",
      "description": "Heat olive oil in pan. Sear chicken with garlic for 10 mins until golden.",
      "time": "10 mins"
    }
  ]
}`;

    const aiRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROK_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: MODEL_NAME,
        messages: [
          { role: 'system', content: 'You are a professional recipe generator API that returns strictly valid JSON without markdown.' },
          { role: 'user', content: prompt }
        ],
        response_format: { type: 'json_object' }
      })
    });

    if (aiRes.ok) {
      const aiData = await aiRes.json();
      const rawContent = aiData.choices?.[0]?.message?.content;
      if (rawContent) {
        const parsed = JSON.parse(rawContent);

        const foodImages = [
          'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80'
        ];
        const randomImage = foodImages[Math.floor(Math.random() * foodImages.length)];

        const newRecipe: Recipe = {
          id: `recipe-ai-${Date.now()}`,
          title: parsed.title || 'AI Chef Special Recipe',
          category: parsed.category || 'Custom AI',
          prepTime: parsed.prepTime || '10 mins',
          cookTime: parsed.cookTime || '15 mins',
          totalTime: parsed.totalTime || '25 mins',
          calories: parsed.calories || '450 kcal',
          rating: 4.9,
          reviewsCount: 'New AI',
          difficulty: parsed.difficulty || 'Medium',
          image: randomImage,
          isSaved: false,
          matchScore: 100,
          ingredients: (parsed.ingredients || []).map((ing: any) => ({
            name: ing.name || 'Ingredient',
            amount: ing.amount || 'as needed',
            emoji: ing.emoji || '🥗'
          })),
          steps: (parsed.steps || []).map((st: any, idx: number) => ({
            stepNumber: st.stepNumber || idx + 1,
            title: st.title || `Step ${idx + 1}`,
            description: st.description || st.text || 'Follow cooking instructions.',
            time: st.time || '5 mins'
          }))
        };

        recipesStore.unshift(newRecipe);

        return res.json({
          success: true,
          data: newRecipe,
          source: 'Qwen 27B AI Model'
        });
      }
    }
  } catch (err) {
    console.error('AI Generation error, using fallback matching:', err);
  }

  // Fallback if AI fails or times out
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
