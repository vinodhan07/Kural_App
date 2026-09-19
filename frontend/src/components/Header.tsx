import React from 'react';
import { UtensilsCrossed, Bell } from 'lucide-react';

export const Header: React.FC = () => {
  return (
    <div className="flex items-center justify-between px-4 py-3 border-b border-[#334155]/40 bg-[#0F172A]/90 sticky top-0 z-30 backdrop-blur-md">
      <div className="flex items-center space-x-2.5">
        <div className="p-2 rounded-full bg-[#FF6B00]/15 text-[#FF6B00]">
          <UtensilsCrossed className="w-5 h-5" />
        </div>
        <span className="text-xl font-extrabold text-white tracking-tight">Recipe Smart</span>
      </div>
      <div className="flex items-center space-x-3">
        <button className="relative p-2 rounded-full text-slate-300 hover:text-white hover:bg-[#1E293B] transition-colors">
          <Bell className="w-5 h-5" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#FF6B00] rounded-full ring-2 ring-[#0F172A]"></span>
        </button>
        <img
          src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80"
          alt="Profile Avatar"
          className="w-9 h-9 rounded-full object-cover ring-2 ring-[#FF6B00]/40"
        />
      </div>
    </div>
  );
};
