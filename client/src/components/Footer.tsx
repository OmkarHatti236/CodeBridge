import React from 'react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-slate-800/80 bg-[#040d21] text-slate-400 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-3">
          <p>© {new Date().getFullYear()} CodeBridge Platform. Crafted for modern software engineers.</p>
          <div className="flex items-center gap-4 text-slate-400">
            <span>Built with clean architecture & production standards</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
