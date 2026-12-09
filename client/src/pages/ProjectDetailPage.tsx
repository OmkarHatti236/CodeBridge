import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { projectsService } from '../services/projectsService';
import { DifficultyBadge } from '../components/common/DifficultyBadge';
import { StatusBadge } from '../components/common/StatusBadge';
import {
  FolderGit2,
  Clock,
  CheckCircle2,
  GitBranch,
  Send,
  Award,
  Layers,
  FileText,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquareQuote
} from 'lucide-react';
import toast from 'react-hot-toast';
import type { IndustryProject, ProjectTask } from '../types';

export const ProjectDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<(IndustryProject & { taskStatuses?: Record<string, string>; taskSubmissions?: Record<string, any> }) | null>(null);
  const [loading, setLoading] = useState(true);

  // Selected task to submit
  const [selectedTask, setSelectedTask] = useState<ProjectTask | null>(null);
  const [repoUrl, setRepoUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Expanded task accordions
  const [expandedTasks, setExpandedTasks] = useState<string[]>([]);

  useEffect(() => {
    const fetchProject = async () => {
      if (!id) return;
      setLoading(true);
      try {
        const data = await projectsService.getProject(id);
        setProject(data);
        if (data.tasks?.[0]?._id) {
          setExpandedTasks([data.tasks[0]._id]);
        }
      } catch (err) {
        toast.error('Failed to load project details');
      } finally {
        setLoading(false);
      }
    };

    fetchProject();
  }, [id]);

  const toggleTask = (taskId: string) => {
    setExpandedTasks((prev) =>
      prev.includes(taskId) ? prev.filter((t) => t !== taskId) : [...prev, taskId]
    );
  };

  const handleOpenSubmit = (task: ProjectTask) => {
    setSelectedTask(task);
    setRepoUrl('');
    setNotes('');
    setCodeSnippet('');
  };

  const handleSubmitTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !selectedTask) return;

    if (!repoUrl.trim()) {
      toast.error('Please provide a repository or pull request URL');
      return;
    }

    setSubmitting(true);
    try {
      const res = await projectsService.submitTask(id, selectedTask._id, {
        repositoryUrl: repoUrl,
        notes,
        codeSnippet,
      });
      toast.success(res.message || 'Task submitted for mentor review!');
      const updated = await projectsService.getProject(id);
      setProject(updated);
      setSelectedTask(null);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
        <p className="text-sm text-slate-400 font-mono">Loading architectural blueprint...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="py-24 text-center">
        <h2 className="text-xl font-bold text-white">Project not found</h2>
        <Link to="/projects" className="mt-4 btn-primary text-xs inline-flex">
          Back to Projects
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumb & Header */}
      <div className="space-y-4">
        <Link to="/projects" className="text-xs text-slate-400 hover:text-white transition-colors">
          ← Back to Industry Projects
        </Link>

        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-6 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                {project.category}
              </span>
              <DifficultyBadge difficulty={project.difficulty} />
              <span className="text-xs text-slate-400 font-mono">~{project.estimatedHours} Hours</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-['Outfit']">
              {project.title}
            </h1>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Requirements & Blueprint (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Overview */}
          <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 space-y-3">
            <h3 className="font-bold text-white text-sm font-['Outfit'] flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-400" />
              Executive Overview
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {project.overview}
            </p>
          </div>

          {/* Business Requirements */}
          <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 space-y-3">
            <h3 className="font-bold text-white text-sm font-['Outfit'] flex items-center gap-2">
              <Layers className="w-4 h-4 text-teal-400" />
              Business & System Requirements
            </h3>
            <div className="text-xs text-slate-300 leading-relaxed whitespace-pre-line bg-slate-900/60 p-4 rounded-xl border border-slate-800 font-mono">
              {project.businessRequirements}
            </div>
          </div>

          {/* Technology Stack */}
          <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 space-y-3">
            <h3 className="font-bold text-white text-sm font-['Outfit']">
              Required Engineering Stack
            </h3>
            <div className="flex flex-wrap gap-2">
              {project.technologyRequirements?.map((tech) => (
                <span
                  key={tech}
                  className="px-3 py-1 rounded-lg text-xs font-mono bg-slate-800 text-teal-300 border border-slate-700"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Implementation Tasks Roadmap (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-base font-['Outfit']">
              Implementation Roadmap ({project.tasks?.length || 0} Phases)
            </h3>
            <span className="text-xs text-slate-400">Complete tasks in sequential order</span>
          </div>

          <div className="space-y-4">
            {project.tasks?.map((task, idx) => {
              const isExpanded = expandedTasks.includes(task._id);
              const taskStatus = project.taskStatuses?.[task._id];
              const taskSub = project.taskSubmissions?.[task._id];
              return (
                <div
                  key={task._id}
                  className="rounded-2xl bg-[#0a1628] border border-slate-800 overflow-hidden shadow-lg"
                >
                  {/* Task Header */}
                  <div
                    onClick={() => toggleTask(task._id)}
                    className="p-5 flex items-center justify-between cursor-pointer hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center font-bold text-xs">
                        {idx + 1}
                      </div>
                      <div>
                        <h4 className="font-bold text-white text-sm font-['Outfit']">{task.title}</h4>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                          <span>~{task.estimatedHours}h</span>
                          <span>•</span>
                          <span className="text-teal-400 font-semibold font-mono">+{task.xpReward} XP</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {taskStatus && <StatusBadge status={taskStatus} />}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenSubmit(task);
                        }}
                        className="btn-primary text-xs py-1 px-3"
                      >
                        {taskStatus ? 'Update Submission' : 'Submit Task'}
                      </button>
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                    </div>
                  </div>

                  {/* Task Expanded Body */}
                  {isExpanded && (
                    <div className="px-5 pb-5 pt-1 border-t border-slate-800/80 space-y-4 text-xs">
                      <div>
                        <h5 className="font-semibold text-slate-300 text-xs mb-1">Task Specification:</h5>
                        <p className="text-slate-400 leading-relaxed">{task.description}</p>
                      </div>

                      {/* Acceptance Criteria */}
                      <div>
                        <h5 className="font-semibold text-teal-400 text-xs mb-2">Acceptance Criteria Checklist:</h5>
                        <ul className="space-y-2">
                          {task.acceptanceCriteria?.map((crit, cIdx) => (
                            <li key={cIdx} className="flex items-start gap-2.5 text-slate-300">
                              <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                              <span>{crit}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {taskSub && (
                        <div className="p-3.5 rounded-xl bg-teal-950/20 border border-teal-500/20 space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-teal-300 flex items-center gap-1.5">
                              <MessageSquareQuote className="w-3.5 h-3.5" /> Mentor Feedback
                            </span>
                            {taskSub.repositoryUrl && (
                              <a
                                href={taskSub.repositoryUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-blue-400 hover:underline font-mono truncate max-w-[240px]"
                              >
                                {taskSub.repositoryUrl}
                              </a>
                            )}
                          </div>
                          {taskSub.reviewFeedback && (
                            <p className="text-slate-300 leading-relaxed">{taskSub.reviewFeedback}</p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Task Submission Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#0a1628] border border-slate-700 shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h3 className="font-bold text-white text-base font-['Outfit']">
                  Submit Task: {selectedTask.title}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Provide your Git repo or PR link for mentor evaluation
                </p>
              </div>
              <button
                onClick={() => setSelectedTask(null)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitTask} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  GitHub / Git Repository URL <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <GitBranch className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="url"
                    required
                    placeholder="https://github.com/username/project/pull/1"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    className="input pl-10"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Architecture & Implementation Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="Explain your approach, design patterns used, trade-offs, and how you met the criteria..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Optional Key Code Snippet
                </label>
                <textarea
                  rows={4}
                  placeholder="// Paste key controller or service logic here..."
                  value={codeSnippet}
                  onChange={(e) => setCodeSnippet(e.target.value)}
                  className="input font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedTask(null)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary text-xs"
                >
                  {submitting ? 'Submitting...' : 'Confirm Submission'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
