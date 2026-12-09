import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { problemsService } from '../services/problemsService';
import { DifficultyBadge } from '../components/common/DifficultyBadge';
import {
  Terminal,
  Search,
  Filter,
  CheckCircle2,
  Award,
  ArrowRight,
  Loader2,
  Clock,
  Sparkles
} from 'lucide-react';
import type { CodingProblem } from '../types';

export const ProblemsListPage: React.FC = () => {
  const [problems, setProblems] = useState<CodingProblem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    const fetchProblems = async () => {
      setLoading(true);
      try {
        const res = await problemsService.getProblems({
          search: search || undefined,
          difficulty: difficulty || undefined,
          category: category || undefined,
        });
        setProblems(res.items || []);
      } catch (err) {
        console.error('Failed to load problems:', err);
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(fetchProblems, 300);
    return () => clearTimeout(timer);
  }, [search, difficulty, category]);

  const categories = [
    'All Categories',
    'Arrays',
    'Strings',
    'Hashing',
    'Sorting',
    'Searching',
    'Recursion',
    'Linked Lists',
    'Stacks',
    'Queues',
    'Trees',
    'Graphs',
    'Dynamic Programming',
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center">
              <Terminal className="w-4 h-4" />
            </div>
            <h1 className="text-2xl font-extrabold text-white font-['Outfit']">Practical Coding Lab</h1>
          </div>
          <p className="text-xs text-slate-400">
            Real-world algorithmic problems designed to test edge cases, memory constraints, and time limits.
          </p>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Search box */}
          <div className="relative min-w-[200px]">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search problem title or tag..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-10 py-1.5 text-xs"
            />
          </div>

          {/* Difficulty filter */}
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

          {/* Category filter */}
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value === 'All Categories' ? '' : e.target.value)}
            className="input py-1.5 text-xs w-auto bg-[#0a1628]"
          >
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Problems Table / List */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-teal-400 animate-spin" />
          <p className="text-xs text-slate-400 font-mono">Loading challenges...</p>
        </div>
      ) : problems.length > 0 ? (
        <div className="rounded-2xl bg-[#0a1628] border border-slate-800 overflow-hidden shadow-xl">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-400 border-b border-slate-800 bg-slate-900/50">
              <tr>
                <th className="py-3.5 px-6 font-semibold">Title</th>
                <th className="py-3.5 px-4 font-semibold">Category</th>
                <th className="py-3.5 px-4 font-semibold">Difficulty</th>
                <th className="py-3.5 px-4 font-semibold">Acceptance</th>
                <th className="py-3.5 px-4 font-semibold">XP Reward</th>
                <th className="py-3.5 px-6 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {problems.map((prob) => {
                const total = prob.attemptCount || 0;
                const success = prob.successCount || 0;
                const rate = total > 0 ? Math.round((success / total) * 100) : 100;

                return (
                  <tr key={prob._id} className="hover:bg-slate-800/30 transition-colors group">
                    <td className="py-4 px-6 font-medium text-slate-200">
                      <Link
                        to={`/problems/${prob._id}`}
                        className="font-bold text-sm text-white group-hover:text-teal-400 transition-colors flex items-center gap-2"
                      >
                        {prob.title}
                      </Link>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {prob.tags?.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-400"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td className="py-4 px-4 text-slate-300">
                      <span className="px-2 py-1 rounded-md bg-slate-800/80 text-[11px] font-medium text-slate-300 border border-slate-700/60">
                        {prob.category}
                      </span>
                    </td>

                    <td className="py-4 px-4">
                      <DifficultyBadge difficulty={prob.difficulty} />
                    </td>

                    <td className="py-4 px-4 text-slate-300">
                      <span className="font-mono">{rate}%</span>
                      <span className="text-[10px] text-slate-500 ml-1">({total} attempts)</span>
                    </td>

                    <td className="py-4 px-4">
                      <span className="inline-flex items-center gap-1 text-teal-400 font-semibold font-mono">
                        <Award className="w-3.5 h-3.5" />
                        +{prob.xpReward || 50} XP
                      </span>
                    </td>

                    <td className="py-4 px-6 text-right">
                      <Link
                        to={`/problems/${prob._id}`}
                        className="btn-primary text-xs py-1.5 px-3.5 inline-flex shadow-sm"
                      >
                        Solve
                        <ArrowRight className="w-3.5 h-3.5 ml-1" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="p-16 rounded-2xl bg-[#0a1628] border border-slate-800 text-center space-y-3">
          <Terminal className="w-10 h-10 text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-white">No coding problems matched your query</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Try adjusting your search terms or clearing the difficulty/category filters.
          </p>
          <button
            onClick={() => {
              setSearch('');
              setDifficulty('');
              setCategory('');
            }}
            className="btn-secondary text-xs"
          >
            Reset Filters
          </button>
        </div>
      )}
    </div>
  );
};
