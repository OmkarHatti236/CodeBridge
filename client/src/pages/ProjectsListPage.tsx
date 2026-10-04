import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { projectsService } from '../services/projectsService';
import { DifficultyBadge } from '../components/common/DifficultyBadge';
import {
  FolderGit2,
  Clock,
  Users,
  CheckSquare,
  ArrowRight,
  Layers,
  Loader2,
  Cpu
} from 'lucide-react';
import type { IndustryProject } from '../types';

export const ProjectsListPage: React.FC = () => {
  const [projects, setProjects] = useState<IndustryProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [difficulty, setDifficulty] = useState('');

  useEffect(() => {
    const fetchProjects = async () => {
      setLoading(true);
      try {
        const res = await projectsService.getProjects({
          difficulty: difficulty || undefined,
        });
        setProjects(res.items || []);
      } catch (err) {
        console.error('Failed to load projects:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchProjects();
  }, [difficulty]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center">
              <FolderGit2 className="w-4 h-4" />
            </div>
            <h1 className="text-2xl font-extrabold text-white font-['Outfit']">Industry Micro-Projects</h1>
          </div>
          <p className="text-xs text-slate-400">
            Build production-grade services following real software requirement specifications and PR-style mentor reviews.
          </p>
        </div>

        {/* Filter */}
        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className="input py-1.5 text-xs w-auto bg-[#0a1628]"
        >
          <option value="">All Project Levels</option>
          <option value="BEGINNER">Beginner</option>
          <option value="INTERMEDIATE">Intermediate</option>
          <option value="ADVANCED">Advanced</option>
        </select>
      </div>

      {/* Projects Grid */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
          <p className="text-xs text-slate-400 font-mono">Loading industry project specifications...</p>
        </div>
      ) : projects.length > 0 ? (
        <div className="grid md:grid-cols-2 gap-6">
          {projects.map((proj) => (
            <div
              key={proj._id}
              className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 hover:border-blue-500/40 transition-all flex flex-col justify-between group shadow-xl"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-blue-400 uppercase tracking-wider">
                    {proj.category}
                  </span>
                  <DifficultyBadge difficulty={proj.difficulty} />
                </div>

                <div>
                  <h3 className="text-xl font-bold text-white font-['Outfit'] group-hover:text-blue-400 transition-colors">
                    {proj.title}
                  </h3>
                  <p className="text-xs text-slate-400 mt-2 line-clamp-3 leading-relaxed">
                    {proj.overview}
                  </p>
                </div>

                {/* Tech tags */}
                <div className="flex flex-wrap gap-1.5">
                  {proj.technologyRequirements?.map((tech) => (
                    <span
                      key={tech}
                      className="px-2 py-0.5 rounded text-[11px] font-mono bg-slate-800 text-teal-300 border border-slate-700/60"
                    >
                      {tech}
                    </span>
                  ))}
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-xs text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>~{proj.estimatedHours || 10} Hours</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-slate-500" />
                    <span>{proj.tasks?.length || 0} Phases</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-slate-500" />
                    <span>{proj.enrolledCount || 1} Enrolled</span>
                  </div>
                </div>
              </div>

              <div className="pt-5 mt-4 border-t border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-400">Industry-aligned MCA capstone scope</span>
                <Link
                  to={`/projects/${proj._id}`}
                  className="btn-primary text-xs py-2 px-4 bg-gradient-to-r from-blue-500 to-teal-500 hover:from-blue-400 hover:to-teal-400 shadow-md shadow-blue-500/20"
                >
                  View Blueprint & Tasks
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-16 rounded-2xl bg-[#0a1628] border border-slate-800 text-center space-y-3">
          <FolderGit2 className="w-10 h-10 text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-white">No projects found</h3>
          <p className="text-xs text-slate-400">Check back shortly or reset your filters.</p>
        </div>
      )}
    </div>
  );
};
