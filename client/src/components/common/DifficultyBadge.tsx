import React from 'react';
import type { Difficulty } from '../../types';

export const DifficultyBadge: React.FC<{ difficulty: Difficulty | string; className?: string }> = ({
  difficulty,
  className = '',
}) => {
  const diff = (difficulty || 'EASY').toUpperCase();

  let colorClasses = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
  if (diff === 'MEDIUM' || diff === 'INTERMEDIATE') {
    colorClasses = 'bg-amber-500/10 text-amber-400 border-amber-500/20';
  } else if (diff === 'HARD' || diff === 'ADVANCED') {
    colorClasses = 'bg-rose-500/10 text-rose-400 border-rose-500/20';
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${colorClasses} ${className}`}
    >
      {diff}
    </span>
  );
};
