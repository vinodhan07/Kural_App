import React, { useState, useEffect } from 'react';
import { Search, SlidersHorizontal, Clock, Star, Flame } from 'lucide-react';
import { Recipe, fetchRecipes } from '../services/api';

interface HomePageProps {
  onNavigateTab: (tabIndex: number, selectedRecipe?: Recipe) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigateTab }) => {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All Recipes');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const categories = [
    { icon: '🔥', label: 'All Recipes' },
    { icon: '🍕', label: 'Italian' },
    { icon: '🥗', label: 'Healthy' },
    { icon: '🍜', label: 'Asian' },
    { icon: '⏱️', label: 'Quick 15-Min' },
    { icon: '🍰', label: 'Desserts' },
    { icon: '🥩', label: 'BBQ' },
    { icon: '🥑', label: 'Vegan' },
  ];

  useEffect(() => {
    fetchRecipes(selectedCategory === 'All Recipes' ? undefined : selectedCategory, searchQuery)
      .then((data) => setRecipes(data));
  }, [selectedCategory, searchQuery]);

  const featuredRecipe = recipes[0];

  return (
    <div className="pb-24 pt-3 px-4 space-y-6">
      {/* Search & Filter */}
      <div className="flex items-center space-x-2.5">
        <div className="flex-1 relative">
          <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search recipes, ingredients, chefs..."
            className="w-full pl-11 pr-4 py-3 bg-[#1E293B] border border-[#334155] rounded-full text-sm text-white placeholder-[#94A3B8] focus:outline-none focus:border-[#FF6B00]"
          />
        </div>
        <button className="p-3 bg-[#FF6B00] rounded-2xl text-white hover:bg-[#FFA24C] transition-colors shadow-lg shadow-[#FF6B00]/20">
          <SlidersHorizontal className="w-5 h-5" />
        </button>
      </div>

      {/* Horizontal Category Scroll */}
      <div className="flex space-x-2 overflow-x-auto pb-2 scrollbar-none">
        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.label;
          return (
            <button
              key={cat.label}
              onClick={() => setSelectedCategory(cat.label)}
              className={`flex items-center space-x-1.5 px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap border transition-all ${
                isSelected
                  ? 'bg-[#FF6B00] border-[#FF6B00] text-white shadow-md shadow-[#FF6B00]/20'
                  : 'bg-[#1E293B] border-[#334155] text-slate-300 hover:border-slate-500'
              }`}
            >
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Featured Today Banner */}
      {featuredRecipe && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Featured Today</h2>
            <button className="text-xs font-semibold text-[#FF6B00] hover:underline">See All</button>
          </div>
          <div
            onClick={() => onNavigateTab(2, featuredRecipe)}
            className="relative h-56 rounded-2xl overflow-hidden border border-[#334155] cursor-pointer group shadow-xl"
          >
            <img
              src={featuredRecipe.image}
              alt={featuredRecipe.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-4 flex flex-col justify-between">
              <div className="flex justify-between items-start">
                <span className="bg-[#FF6B00] text-white text-[11px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-md">
                  <Flame className="w-3.5 h-3.5 fill-white" /> Chef Special
                </span>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold text-white leading-snug">{featuredRecipe.title}</h3>
                <div className="flex items-center space-x-3 text-xs text-slate-300 font-medium">
                  <span className="flex items-center space-x-1">
                    <Clock className="w-3.5 h-3.5 text-[#94A3B8]" />
                    <span>{featuredRecipe.prepTime}</span>
                  </span>
                  <span className="flex items-center space-x-1 text-amber-400">
                    <Star className="w-3.5 h-3.5 fill-amber-400" />
                    <span>{featuredRecipe.rating} ★ ({featuredRecipe.reviewsCount})</span>
                  </span>
                  <span className="text-[#FFA24C]">{featuredRecipe.calories}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Popular This Week Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Popular This Week</h2>
          <button onClick={() => onNavigateTab(1)} className="text-xs font-semibold text-[#FF6B00] hover:underline">
            From Fridge →
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3.5">
          {recipes.slice(1).map((recipe) => (
            <div
              key={recipe.id}
              onClick={() => onNavigateTab(2, recipe)}
              className="bg-[#1E293B] border border-[#334155] rounded-2xl overflow-hidden cursor-pointer hover:border-[#FF6B00]/50 transition-colors shadow-md"
            >
              <img src={recipe.image} alt={recipe.title} className="w-full h-28 object-cover" />
              <div className="p-3 space-y-2">
                <h4 className="text-xs font-bold text-white line-clamp-2 leading-snug">{recipe.title}</h4>
                <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                  <span className="flex items-center text-amber-400 font-semibold">
                    <Star className="w-3 h-3 fill-amber-400 mr-1" />
                    {recipe.rating} ★
                  </span>
                  <span>{recipe.prepTime}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
