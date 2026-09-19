import React, { useState } from 'react';
import { ArrowLeft, Bookmark, BookmarkCheck, Clock, Flame, Star, CheckCircle, Circle, Play } from 'lucide-react';
import { Recipe, toggleSaveRecipe } from '../services/api';

interface RecipeResultPageProps {
  recipe: Recipe | null;
  onNavigateTab: (tabIndex: number) => void;
}

export const RecipeResultPage: React.FC<RecipeResultPageProps> = ({ recipe, onNavigateTab }) => {
  const [isSaved, setIsSaved] = useState<boolean>(recipe?.isSaved || false);

  if (!recipe) {
    return (
      <div className="p-8 text-center space-y-4">
        <p className="text-slate-400 text-sm">No recipe selected yet.</p>
        <button
          onClick={() => onNavigateTab(1)}
          className="px-6 py-2.5 bg-[#FF6B00] text-white font-bold text-xs rounded-full"
        >
          Select Ingredients →
        </button>
      </div>
    );
  }

  const handleSaveToggle = async () => {
    const newSaved = await toggleSaveRecipe(recipe.id);
    setIsSaved(newSaved);
  };

  return (
    <div className="pb-28 pt-3 px-4 space-y-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <button onClick={() => onNavigateTab(1)} className="p-2 rounded-full bg-[#1E293B] text-slate-300 hover:text-white">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="text-center">
          <h1 className="text-sm font-bold text-white">Generated Recipe</h1>
          <span className="text-[11px] font-semibold text-[#FF6B00]">Smart Match {recipe.matchScore || 100}%</span>
        </div>
        <button onClick={handleSaveToggle} className="p-2 rounded-full bg-[#1E293B] text-[#FF6B00]">
          {isSaved ? <BookmarkCheck className="w-5 h-5 fill-[#FF6B00]" /> : <Bookmark className="w-5 h-5" />}
        </button>
      </div>

      {/* Recipe Hero Banner */}
      <div className="relative h-60 rounded-2xl overflow-hidden border border-[#334155] shadow-xl">
        <img src={recipe.image} alt={recipe.title} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent p-4 flex flex-col justify-end">
          <h2 className="text-xl font-extrabold text-white leading-snug">{recipe.title}</h2>
          <div className="flex flex-wrap gap-2 mt-2">
            <span className="bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-lg text-xs text-white flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#94A3B8]" /> {recipe.totalTime || recipe.prepTime}
            </span>
            <span className="bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-lg text-xs text-white flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-[#FF6B00]" /> {recipe.calories}
            </span>
            <span className="bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-lg text-xs text-amber-400 flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-amber-400" /> {recipe.rating} ★
            </span>
          </div>
        </div>
      </div>

      {/* Bookmark Save Action */}
      <button
        onClick={() => {
          handleSaveToggle();
          onNavigateTab(3);
        }}
        className="w-full py-3.5 bg-[#FF6B00] text-white font-bold text-sm rounded-2xl shadow-lg flex items-center justify-center space-x-2 hover:bg-[#FFA24C] transition-colors"
      >
        <Bookmark className="w-4 h-4 fill-white" />
        <span>{isSaved ? 'Saved in Cookbook — View All Saved' : 'Bookmark & Save Recipe'}</span>
      </button>

      {/* Ingredients Needed Checklist */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white">Ingredients Needed ({recipe.ingredients.length} items)</h3>
          <span className="text-xs font-bold text-green-500">In Fridge</span>
        </div>
        <div className="space-y-2">
          {recipe.ingredients.map((ing, idx) => (
            <div key={idx} className="flex items-center justify-between p-3 bg-[#1E293B] border border-[#334155] rounded-xl text-xs">
              <div className="flex items-center space-x-2.5">
                <span className="text-base">{ing.emoji}</span>
                <span className="font-semibold text-white">{ing.name} ({ing.amount})</span>
              </div>
              <CheckCircle className="w-4 h-4 text-green-500" />
            </div>
          ))}
        </div>
      </div>

      {/* Step-by-Step Cooking Instructions */}
      <div className="space-y-3">
        <h3 className="text-base font-bold text-white">Step-by-Step Instructions ({recipe.steps.length} Steps)</h3>
        <div className="space-y-3">
          {recipe.steps.map((step) => (
            <div key={step.stepNumber} className="p-4 bg-[#1E293B] border border-[#334155] rounded-2xl space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <span className="w-7 h-7 rounded-full bg-[#FF6B00] text-white text-xs font-extrabold flex items-center justify-center">
                    {step.stepNumber}
                  </span>
                  <h4 className="text-sm font-bold text-white">{step.title}</h4>
                </div>
                <span className="text-xs text-[#FFA24C] font-semibold">{step.time}</span>
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed pl-9">{step.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Start Cooking Mode CTA */}
      <button className="w-full py-3.5 bg-[#FF6B00] text-white font-bold text-sm rounded-3xl shadow-xl flex items-center justify-center space-x-2">
        <Play className="w-4 h-4 fill-white" />
        <span>▶ Start Cooking Mode (Step 1 of {recipe.steps.length})</span>
      </button>
    </div>
  );
};
