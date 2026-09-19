import React, { useState } from 'react';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { HomePage } from './pages/HomePage';
import { IngredientInputPage } from './pages/IngredientInputPage';
import { RecipeResultPage } from './pages/RecipeResultPage';
import { SavedRecipesPage } from './pages/SavedRecipesPage';
import { Recipe } from './services/api';

export const App: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<number>(0);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);

  const handleNavigateTab = (tabIndex: number, recipe?: Recipe) => {
    if (recipe) {
      setSelectedRecipe(recipe);
    }
    setCurrentTab(tabIndex);
  };

  return (
    <div className="min-h-screen bg-[#0F172A] text-white flex justify-center">
      <div className="w-full max-w-md min-h-screen bg-[#0F172A] relative flex flex-col shadow-2xl border-x border-[#334155]/30">
        <Header />

        <main className="flex-1">
          {currentTab === 0 && <HomePage onNavigateTab={handleNavigateTab} />}
          {currentTab === 1 && <IngredientInputPage onNavigateTab={handleNavigateTab} />}
          {currentTab === 2 && <RecipeResultPage recipe={selectedRecipe} onNavigateTab={handleNavigateTab} />}
          {currentTab === 3 && <SavedRecipesPage onNavigateTab={handleNavigateTab} />}
        </main>

        <BottomNav currentTab={currentTab} onSelectTab={handleNavigateTab} />
      </div>
    </div>
  );
};

export default App;
