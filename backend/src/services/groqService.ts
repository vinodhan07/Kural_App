import { Recipe } from '../data/recipesData';

const GROQ_API_KEY = process.env.GROQ_API_KEY || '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';
const GROQ_MODEL = process.env.GROQ_MODEL || 'qwen/qwen3.8-27b';
const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

export async function generateRecipeWithGroq(ingredients: string[]): Promise<Recipe | null> {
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

  try {
    const response = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [
          {
            role: 'system',
            content: 'You are a professional recipe generator API that returns strictly valid JSON without markdown formatting.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        response_format: { type: 'json_object' }
      })
    });

    if (!response.ok) {
      console.error(`Groq API Error: ${response.status} ${response.statusText}`);
      return null;
    }

    const data = await response.json();
    const rawContent = data.choices?.[0]?.message?.content;

    if (!rawContent) {
      return null;
    }

    const parsed = JSON.parse(rawContent);

    const foodImages = [
      'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80'
    ];
    const randomImage = foodImages[Math.floor(Math.random() * foodImages.length)];

    const recipe: Recipe = {
      id: `recipe-groq-${Date.now()}`,
      title: parsed.title || 'Groq AI Special Recipe',
      category: parsed.category || 'Custom AI',
      prepTime: parsed.prepTime || '10 mins',
      cookTime: parsed.cookTime || '15 mins',
      totalTime: parsed.totalTime || '25 mins',
      calories: parsed.calories || '420 kcal',
      rating: 4.9,
      reviewsCount: 'Groq AI',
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

    return recipe;
  } catch (error) {
    console.error('Failed to generate recipe with Groq API:', error);
    return null;
  }
}
