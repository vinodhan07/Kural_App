import React from 'react';
import { Home, Refrigerator, BookOpen, Bookmark } from 'lucide-react';

interface BottomNavProps {
  currentTab: number;
  onSelectTab: (index: number) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, onSelectTab }) => {
  const tabs = [
    { label: 'Home', icon: Home },
    { label: 'Ingredients', icon: Refrigerator },
    { label: 'Recipe', icon: BookOpen },
    { label: 'Saved', icon: Bookmark },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto z-40 bg-[#1E293B]/95 backdrop-blur-lg border-t border-[#334155] shadow-2xl">
      <div className="flex items-center justify-around py-2 px-1">
        {tabs.map((tab, idx) => {
          const IconComponent = tab.icon;
          const isActive = currentTab === idx;
          return (
            <button
              key={tab.label}
              onClick={() => onSelectTab(idx)}
              className={`flex flex-col items-center py-1 px-3 rounded-xl transition-all duration-200 ${
                isActive ? 'text-[#FF6B00]' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <IconComponent className={`w-5 h-5 mb-1 ${isActive ? 'scale-110' : ''}`} />
              <span className={`text-[11px] font-semibold ${isActive ? 'text-[#FF6B00]' : ''}`}>
                {tab.label}
              </span>
              {isActive && (
                <span className="w-1 h-1 bg-[#FF6B00] rounded-full mt-0.5"></span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
