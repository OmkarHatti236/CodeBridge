import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { debuggingService } from '../services/debuggingService';
import { DifficultyBadge } from '../components/common/DifficultyBadge';
import {
  Bug,
  Search,
  Filter,
  CheckCircle2,
  Award,
  ArrowRight,
  Loader2,
  AlertTriangle,
  Flame
} from 'lucide-react';
import type { DebuggingExercise } from '../types';

export const DebuggingListPage: React.FC = () => {
  const [exercises, setExercises] = useState<DebuggingExercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [difficulty, setDifficulty] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    const fetchExercises = async () => {
      setLoading(true);
      try {
        const res = await debuggingService.getExercises({
          difficulty: difficulty || undefined,
          category: category || undefined,
        });
        setExercises(res.items || []);
      } catch (err) {
        console.error('Failed to load debugging exercises:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchExercises();
  }, [difficulty, category]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Bug className="w-4 h-4" />
            </div>
            <h1 className="text-2xl font-extrabold text-white font-['Outfit']">Interactive Debugging Arena</h1>
          </div>
          <p className="text-xs text-slate-400">
            Diagnose and fix real production software defects: off-by-one errors, async race conditions, memory leaks, and logic flaws.
          </p>
        </div>

        {/* Filter */}
        <div className="flex items-center gap-3">
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="input py-1.5 text-xs w-auto bg-[#0a1628]"
          >
            <option value="">All Difficulties</option>
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="input py-1.5 text-xs w-auto bg-[#0a1628]"
          >
            <option value="">All Categories</option>
            <option value="Logic Errors">Logic Errors</option>
            <option value="Off-by-One Errors">Off-by-One Errors</option>
            <option value="Null/Undefined Errors">Null/Undefined Errors</option>
            <option value="Recursion Errors">Recursion Errors</option>
            <option value="Missing Return">Missing Return</option>
            <option value="Async/Await Errors">Async/Await Errors</option>
            <option value="Array Index Errors">Array Index Errors</option>
          </select>
        </div>
      </div>

      {/* Grid of Debugging Cards */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
          <p className="text-xs text-slate-400 font-mono">Loading production bug scenarios...</p>
        </div>
      ) : exercises.length > 0 ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {exercises.map((item) => (
            <div
              key={item._id}
              className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 hover:border-amber-500/40 transition-all flex flex-col justify-between group shadow-lg"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-mono uppercase bg-slate-800 text-slate-300">
                    {item.language}
                  </span>
                  <DifficultyBadge difficulty={item.difficulty} />
                </div>

                <h3 className="text-base font-bold text-white font-['Outfit'] group-hover:text-amber-400 transition-colors mb-2">
                  {item.title}
                </h3>

                <p className="text-xs text-slate-400 leading-relaxed line-clamp-3 mb-4">
                  {item.scenario}
                </p>

                <div className="flex flex-wrap gap-1.5 mb-4">
                  {item.tags?.map((t) => (
                    <span key={t} className="px-2 py-0.5 rounded text-[10px] bg-slate-900 text-slate-400 border border-slate-800">
                      #{t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400">
                  <Award className="w-3.5 h-3.5" />
                  +{item.xpReward || 60} XP
                </span>

                <Link
                  to={`/debugging/${item._id}`}
                  className="btn-primary text-xs py-1 px-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500"
                >
                  Inspect & Fix
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-16 rounded-2xl bg-[#0a1628] border border-slate-800 text-center space-y-3">
          <Bug className="w-10 h-10 text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-white">No debugging exercises found</h3>
          <p className="text-xs text-slate-400">Try switching the filters above.</p>
        </div>
      )}
    </div>
  );
};
