import React, { useState, useEffect } from 'react';
import { Search, LayoutGrid, Star, Bookmark, Plus } from 'lucide-react';
import { Recipe, fetchSavedRecipes } from '../services/api';

interface SavedRecipesPageProps {
  onNavigateTab: (tabIndex: number, selectedRecipe?: Recipe) => void;
}

export const SavedRecipesPage: React.FC<SavedRecipesPageProps> = ({ onNavigateTab }) => {
  const [savedRecipes, setSavedRecipes] = useState<Recipe[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<string>('All Saved');

  const filters = ['All Saved', '⏱️ Quick Dinner', '🥑 High Protein', '🍝 Italian', '🥗 Keto'];

  useEffect(() => {
    fetchSavedRecipes().then((data) => setSavedRecipes(data));
  }, []);

  return (
    <div className="pb-28 pt-3 px-4 space-y-6 relative min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-white">Saved Recipes</h1>
          <p className="text-xs text-[#94A3B8]">{savedRecipes.length} recipes in your cookbook</p>
        </div>
        <div className="flex items-center space-x-1">
          <button className="p-2 text-[#94A3B8] hover:text-white">
            <Search className="w-5 h-5" />
          </button>
          <button className="p-2 text-[#FF6B00]">
            <LayoutGrid className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex space-x-2 overflow-x-auto pb-2 scrollbar-none">
        {filters.map((filter) => {
          const isSelected = selectedFilter === filter;
          return (
            <button
              key={filter}
              onClick={() => setSelectedFilter(filter)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap border transition-all ${
                isSelected
                  ? 'bg-[#FF6B00] border-[#FF6B00] text-white shadow-md shadow-[#FF6B00]/20'
                  : 'bg-[#1E293B] border-[#334155] text-slate-300'
              }`}
            >
              {filter}
            </button>
          );
        })}
      </div>

      {/* 2-Column Saved Recipes Grid */}
      <div className="grid grid-cols-2 gap-3.5">
        {savedRecipes.map((recipe) => (
          <div
            key={recipe.id}
            onClick={() => onNavigateTab(2, recipe)}
            className="bg-[#1E293B] border border-[#334155] rounded-2xl overflow-hidden cursor-pointer hover:border-[#FF6B00]/50 transition-all shadow-md group"
          >
            <div className="relative h-28">
              <img src={recipe.image} alt={recipe.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
              <div className="absolute top-2 right-2 p-1.5 bg-black/60 backdrop-blur-md rounded-full text-[#FF6B00]">
                <Bookmark className="w-3.5 h-3.5 fill-[#FF6B00]" />
              </div>
            </div>
            <div className="p-3 space-y-1.5">
              <h4 className="text-xs font-bold text-white line-clamp-2 leading-snug">{recipe.title}</h4>
              <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                <span className="flex items-center text-amber-400 font-semibold">
                  <Star className="w-3 h-3 fill-amber-400 mr-1" />
                  {recipe.rating} ★
                </span>
                <span>{recipe.prepTime}</span>
              </div>
              <p className="text-[10px] text-[#FFA24C] font-semibold">{recipe.calories}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Floating Action Button */}
      <div className="fixed bottom-24 right-5 z-30">
        <button className="px-4 py-3 bg-[#FF6B00] text-white text-xs font-bold rounded-full shadow-xl flex items-center space-x-1.5 hover:bg-[#FFA24C] transition-all">
          <Plus className="w-4 h-4" />
          <span>New Collection</span>
        </button>
      </div>
    </div>
  );
};
