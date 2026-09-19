import React, { useState } from 'react';
import { ArrowLeft, Refrigerator, Camera, Plus, X, Sparkles } from 'lucide-react';
import { generateRecipe, Recipe } from '../services/api';

interface IngredientInputPageProps {
  onNavigateTab: (tabIndex: number, generatedRecipe?: Recipe) => void;
}

export const IngredientInputPage: React.FC<IngredientInputPageProps> = ({ onNavigateTab }) => {
  const [inputVal, setInputVal] = useState<string>('');
  const [selectedIngredients, setSelectedIngredients] = useState<Array<{ name: string; emoji: string }>>([
    { name: 'Chicken Breast', emoji: '🍗' },
    { name: 'Cherry Tomatoes', emoji: '🍅' },
    { name: 'Garlic', emoji: '🧄' },
    { name: 'Mozzarella Cheese', emoji: '🧀' },
    { name: 'Fresh Basil', emoji: '🌿' },
  ]);
  const [loading, setLoading] = useState<boolean>(false);

  const quickStaples = [
    { name: 'Potatoes', emoji: '🥔' },
    { name: 'Onions', emoji: '🧅' },
    { name: 'Eggs', emoji: '🥚' },
    { name: 'Avocado', emoji: '🥑' },
    { name: 'Butter', emoji: '🧈' },
    { name: 'Rice', emoji: '🍚' },
    { name: 'Chili', emoji: '🌶️' },
    { name: 'Olive Oil', emoji: '🫒' },
  ];

  const handleAdd = (name: string, emoji: string = '🥕') => {
    if (!name.trim()) return;
    if (!selectedIngredients.some((i) => i.name.toLowerCase() === name.toLowerCase())) {
      setSelectedIngredients([...selectedIngredients, { name: name.trim(), emoji }]);
      setInputVal('');
    }
  };

  const handleRemove = (index: number) => {
    setSelectedIngredients(selectedIngredients.filter((_, i) => i !== index));
  };

  const handleGenerate = async () => {
    setLoading(true);
    const ingNames = selectedIngredients.map((i) => i.name);
    const recipe = await generateRecipe(ingNames);
    setLoading(false);

    if (recipe) {
      onNavigateTab(2, recipe);
    }
  };

  return (
    <div className="pb-28 pt-3 px-4 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <button onClick={() => onNavigateTab(0)} className="p-2 rounded-full bg-[#1E293B] text-slate-300 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-extrabold text-white">What's in your Fridge?</h1>
            <p className="text-xs text-[#94A3B8]">Add ingredients to generate custom recipes</p>
          </div>
        </div>
        <button className="p-2.5 bg-[#1E293B] border border-[#334155] rounded-xl text-[#FF6B00]">
          <Camera className="w-5 h-5" />
        </button>
      </div>

      {/* Input Box */}
      <div className="p-1.5 bg-[#1E293B] border border-[#334155] rounded-full flex items-center shadow-lg">
        <Refrigerator className="w-5 h-5 ml-3 text-[#94A3B8]" />
        <input
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd(inputVal)}
          placeholder="Type or select an ingredient..."
          className="flex-1 bg-transparent px-3 py-2.5 text-sm text-white placeholder-[#94A3B8] focus:outline-none"
        />
        <button
          onClick={() => handleAdd(inputVal)}
          className="px-4 py-2 bg-[#FF6B00] text-white text-xs font-bold rounded-full hover:bg-[#FFA24C] transition-colors"
        >
          + Add
        </button>
      </div>

      {/* Selected Ingredients Tags */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">
            Your Selected Ingredients ({selectedIngredients.length})
          </h2>
          {selectedIngredients.length > 0 && (
            <button onClick={() => setSelectedIngredients([])} className="text-xs text-[#94A3B8] hover:text-white">
              Clear All
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {selectedIngredients.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center space-x-2 px-3.5 py-2 bg-[#1E293B] border border-[#FF6B00]/40 rounded-full text-xs font-semibold text-white shadow-sm"
            >
              <span>{item.emoji}</span>
              <span>{item.name}</span>
              <button onClick={() => handleRemove(idx)} className="text-[#94A3B8] hover:text-white ml-1">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Pantry Staples */}
      <div className="space-y-3">
        <div>
          <h2 className="text-sm font-bold text-white">Quick Pantry Staples</h2>
          <p className="text-xs text-[#94A3B8]">Tap to quickly add items from your pantry</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {quickStaples.map((staple) => (
            <button
              key={staple.name}
              onClick={() => handleAdd(staple.name, staple.emoji)}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-[#1E293B] border border-[#334155] rounded-xl text-xs text-[#94A3B8] hover:border-[#FF6B00] hover:text-white transition-all"
            >
              <span>{staple.emoji}</span>
              <span>{staple.name}</span>
              <Plus className="w-3 h-3 text-[#FF6B00]" />
            </button>
          ))}
        </div>
      </div>

      {/* Generate CTA Button */}
      <div className="pt-4">
        <button
          onClick={handleGenerate}
          disabled={loading}
          className="w-full py-4 bg-gradient-to-r from-[#FF6B00] to-[#FFA24C] text-white font-extrabold text-sm rounded-3xl shadow-xl shadow-[#FF6B00]/25 flex items-center justify-center space-x-2 hover:brightness-110 active:scale-[0.99] transition-all disabled:opacity-50"
        >
          <Sparkles className="w-5 h-5 fill-white" />
          <span>{loading ? 'Generating Recipe...' : `✨ Generate Smart Recipe (${selectedIngredients.length} ingredients)`}</span>
        </button>
      </div>
    </div>
  );
};
