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

export const initialRecipes: Recipe[] = [
  {
    id: 'tuscan-chicken',
    title: 'Creamy Garlic Butter Tuscan Chicken',
    category: 'Italian',
    prepTime: '10 mins',
    cookTime: '15 mins',
    totalTime: '25 mins',
    calories: '420 kcal',
    rating: 4.9,
    reviewsCount: '1.8k',
    difficulty: 'Medium',
    image: 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80',
    isSaved: true,
    ingredients: [
      { name: 'Chicken Breast', emoji: '🍗', amount: '500g (sliced)' },
      { name: 'Cherry Tomatoes', emoji: '🍅', amount: '1 cup (halved)' },
      { name: 'Garlic', emoji: '🧄', amount: '4 cloves (minced)' },
      { name: 'Mozzarella & Parmesan Cheese', emoji: '🧀', amount: '1/2 cup' },
      { name: 'Fresh Basil & Heavy Cream', emoji: '🌿', amount: '1/2 cup cream' },
      { name: 'Olive Oil', emoji: '🫒', amount: '2 tbsp' }
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Sear the Chicken',
        description: 'Season chicken slices with salt & pepper. Heat olive oil in a skillet over medium-high heat and sear for 6 mins until golden brown.',
        time: '6 mins'
      },
      {
        stepNumber: 2,
        title: 'Saute Garlic & Tomatoes',
        description: 'Add minced garlic and cherry tomatoes to the pan. Cook for 3 mins until tomatoes burst and release juices.',
        time: '3 mins'
      },
      {
        stepNumber: 3,
        title: 'Simmer Creamy Sauce',
        description: 'Pour in heavy cream, add fresh basil, and stir in parmesan cheese. Simmer for 4 mins until cream sauce thickens.',
        time: '4 mins'
      },
      {
        stepNumber: 4,
        title: 'Combine & Serve',
        description: 'Return chicken cutlets to skillet, coat with Tuscan garlic sauce, top with melted mozzarella, and serve hot!',
        time: '2 mins'
      }
    ]
  },
  {
    id: 'glazed-salmon',
    title: 'Spicy Honey Glazed Salmon',
    category: 'Healthy',
    prepTime: '5 mins',
    cookTime: '15 mins',
    totalTime: '20 mins',
    calories: '380 kcal',
    rating: 4.8,
    reviewsCount: '950',
    difficulty: 'Easy',
    image: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=800&q=80',
    isSaved: true,
    ingredients: [
      { name: 'Salmon Fillets', emoji: '🐟', amount: '2 fillets' },
      { name: 'Honey', emoji: '🍯', amount: '2 tbsp' },
      { name: 'Garlic', emoji: '🧄', amount: '2 cloves' },
      { name: 'Chili Flakes', emoji: '🌶️', amount: '1 tsp' },
      { name: 'Soy Sauce', emoji: '🍶', amount: '1 tbsp' }
    ],
    steps: [
      { stepNumber: 1, title: 'Prepare Glaze', description: 'Whisk honey, soy sauce, minced garlic, and chili flakes in a bowl.', time: '3 mins' },
      { stepNumber: 2, title: 'Sear Salmon', description: 'Sear salmon skin-side down for 5 mins until crisp.', time: '5 mins' },
      { stepNumber: 3, title: 'Glaze & Caramelize', description: 'Pour glaze over salmon and spoon over fillets until glossy.', time: '4 mins' }
    ]
  },
  {
    id: 'avocado-pesto-pasta',
    title: 'Avocado Pesto Pasta',
    category: 'Vegan',
    prepTime: '5 mins',
    cookTime: '12 mins',
    totalTime: '17 mins',
    calories: '450 kcal',
    rating: 4.7,
    reviewsCount: '620',
    difficulty: 'Easy',
    image: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80',
    isSaved: true,
    ingredients: [
      { name: 'Pasta', emoji: '🍝', amount: '250g' },
      { name: 'Avocado', emoji: '🥑', amount: '1 ripe' },
      { name: 'Fresh Basil', emoji: '🌿', amount: '1 cup' },
      { name: 'Garlic', emoji: '🧄', amount: '2 cloves' },
      { name: 'Olive Oil', emoji: '🫒', amount: '3 tbsp' }
    ],
    steps: [
      { stepNumber: 1, title: 'Boil Pasta', description: 'Cook pasta in salted boiling water according to package directions.', time: '10 mins' },
      { stepNumber: 2, title: 'Blend Pesto', description: 'Blend avocado, basil, garlic, lemon juice, and olive oil until smooth.', time: '3 mins' },
      { stepNumber: 3, title: 'Toss & Serve', description: 'Toss hot pasta with avocado pesto and garnish with cherry tomatoes.', time: '2 mins' }
    ]
  },
  {
    id: 'smoky-beef-tacos',
    title: 'Slow Cooker Smoky Beef Tacos',
    category: 'BBQ',
    prepTime: '10 mins',
    cookTime: '25 mins',
    totalTime: '35 mins',
    calories: '520 kcal',
    rating: 4.9,
    reviewsCount: '2.1k',
    difficulty: 'Medium',
    image: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=800&q=80',
    isSaved: true,
    ingredients: [
      { name: 'Ground Beef', emoji: '🥩', amount: '400g' },
      { name: 'Taco Shells', emoji: '🌮', amount: '6 shells' },
      { name: 'Onions', emoji: '🧅', amount: '1 diced' },
      { name: 'Cheddar Cheese', emoji: '🧀', amount: '1/2 cup' },
      { name: 'Chili Powder', emoji: '🌶️', amount: '1 tbsp' }
    ],
    steps: [
      { stepNumber: 1, title: 'Brown Meat', description: 'Cook ground beef and onions in a pan over medium heat.', time: '8 mins' },
      { stepNumber: 2, title: 'Season & Simmer', description: 'Add taco seasoning and 1/4 cup water. Simmer until sauce reduces.', time: '5 mins' },
      { stepNumber: 3, title: 'Assemble Tacos', description: 'Fill warm taco shells with beef, cheese, shredded lettuce, and salsa.', time: '4 mins' }
    ]
  },
  {
    id: 'quinoa-salad-bowl',
    title: 'Mediterranean Quinoa Bowl',
    category: 'Healthy',
    prepTime: '10 mins',
    cookTime: '10 mins',
    totalTime: '20 mins',
    calories: '310 kcal',
    rating: 4.6,
    reviewsCount: '480',
    difficulty: 'Easy',
    image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80',
    isSaved: true,
    ingredients: [
      { name: 'Quinoa', emoji: '🍚', amount: '1 cup cooked' },
      { name: 'Cherry Tomatoes', emoji: '🍅', amount: '1/2 cup' },
      { name: 'Cucumber', emoji: '🥒', amount: '1 diced' },
      { name: 'Feta Cheese', emoji: '🧀', amount: '50g' },
      { name: 'Olive Oil', emoji: '🫒', amount: '2 tbsp' }
    ],
    steps: [
      { stepNumber: 1, title: 'Fluff Quinoa', description: 'Fluff cooked quinoa with a fork and let cool slightly.', time: '2 mins' },
      { stepNumber: 2, title: 'Combine Veggies', description: 'Toss in diced cucumber, cherry tomatoes, and crumbled feta cheese.', time: '5 mins' },
      { stepNumber: 3, title: 'Dress & Serve', description: 'Drizzle with extra virgin olive oil and fresh lemon juice.', time: '2 mins' }
    ]
  },
  {
    id: 'tonkotsu-ramen',
    title: 'Classic Japanese Tonkotsu Ramen',
    category: 'Asian',
    prepTime: '15 mins',
    cookTime: '30 mins',
    totalTime: '45 mins',
    calories: '610 kcal',
    rating: 4.9,
    reviewsCount: '3.4k',
    difficulty: 'Hard',
    image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
    isSaved: true,
    ingredients: [
      { name: 'Ramen Noodles', emoji: '🍜', amount: '2 portions' },
      { name: 'Pork Belly (Chashu)', emoji: '🥩', amount: '4 slices' },
      { name: 'Ramen Egg', emoji: '🥚', amount: '2 soft-boiled' },
      { name: 'Green Onions', emoji: '🧅', amount: '2 stalks' },
      { name: 'Rich Pork Broth', emoji: '🍲', amount: '4 cups' }
    ],
    steps: [
      { stepNumber: 1, title: 'Heat Broth', description: 'Bring rich pork broth to a rolling simmer in a deep pot.', time: '10 mins' },
      { stepNumber: 2, title: 'Cook Noodles', description: 'Boil fresh ramen noodles for 2 minutes until al dente.', time: '2 mins' },
      { stepNumber: 3, title: 'Assemble Bowls', description: 'Divide noodles into bowls, pour hot broth, and top with chashu pork & egg.', time: '5 mins' }
    ]
  }
];
