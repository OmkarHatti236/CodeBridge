import React, { useEffect, useState } from 'react';
import { adminService } from '../services/adminService';
import { StatusBadge } from '../components/common/StatusBadge';
import {
  ShieldCheck,
  Users,
  Terminal,
  FolderGit2,
  CheckCircle2,
  XCircle,
  ExternalLink,
  MessageSquare,
  Award,
  Loader2,
  AlertTriangle
} from 'lucide-react';
import toast from 'react-hot-toast';

export const AdminDashboardPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'submissions' | 'users' | 'analytics'>('submissions');
  const [loading, setLoading] = useState(true);

  // Data states
  const [analytics, setAnalytics] = useState<any | null>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);

  // Review modal state
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [selectedSub, setSelectedSub] = useState<any | null>(null);
  const [reviewStatus, setReviewStatus] = useState<'COMPLETED' | 'REVISION_REQUESTED'>('COMPLETED');
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [xpAwarded, setXpAwarded] = useState(100);
  const [reviewing, setReviewing] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [statsData, subsData, usersData] = await Promise.all([
          adminService.getPlatformAnalytics(),
          adminService.getProjectSubmissions(),
          adminService.getUsers(),
        ]);
        setAnalytics(statsData);
        setSubmissions(subsData || []);
        setUsers(usersData.items || usersData || []);
      } catch (err) {
        console.error('Failed to load admin data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleOpenReview = (sub: any) => {
    setSelectedSub(sub);
    setReviewStatus('COMPLETED');
    setReviewFeedback('');
    setXpAwarded(sub.project?.tasks?.find((t: any) => t._id === sub.taskId)?.xpReward || 100);
    setReviewModalOpen(true);
  };

  const handleConfirmReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSub) return;

    if (!reviewFeedback.trim()) {
      toast.error('Please provide architectural feedback for the student');
      return;
    }

    setReviewing(true);
    try {
      await adminService.reviewProjectSubmission(selectedSub._id, {
        status: reviewStatus,
        reviewFeedback,
        xpAwarded: reviewStatus === 'COMPLETED' ? xpAwarded : 0,
      });

      toast.success('Project submission evaluated successfully');
      setReviewModalOpen(false);

      // Refresh submissions
      const updated = await adminService.getProjectSubmissions();
      setSubmissions(updated);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Review evaluation failed');
    } finally {
      setReviewing(false);
    }
  };

  const handleToggleUserRole = async (userId: string, currentRole: string) => {
    const newRole = currentRole === 'ADMIN' ? 'STUDENT' : 'ADMIN';
    try {
      await adminService.updateUserStatus(userId, { role: newRole as any });
      toast.success(`User role updated to ${newRole}`);
      const updated = await adminService.getUsers();
      setUsers(updated.items || updated);
    } catch (err: any) {
      toast.error('Failed to update user role');
    }
  };

  const handleToggleUserActive = async (userId: string, currentStatus: boolean) => {
    try {
      await adminService.updateUserStatus(userId, { isActive: !currentStatus });
      toast.success(`User status toggled`);
      const updated = await adminService.getUsers();
      setUsers(updated.items || updated);
    } catch (err: any) {
      toast.error('Failed to toggle status');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
        <p className="text-sm text-slate-400 font-mono">Loading administrator console...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h1 className="text-2xl font-extrabold text-white font-['Outfit']">Admin Control Center</h1>
          </div>
          <p className="text-xs text-slate-400">
            Oversee student engagement, evaluate industry micro-projects, and manage academic content.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
          <button
            onClick={() => setActiveTab('submissions')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'submissions'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Project Reviews ({submissions.length})
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'users'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            User Accounts ({users.length})
          </button>

          <button
            onClick={() => setActiveTab('analytics')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'analytics'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Platform Telemetry
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0a1628] border border-slate-800">
          <div className="text-xs text-slate-400">Total Users</div>
          <div className="text-2xl font-extrabold text-white font-['Outfit'] mt-1">
            {analytics?.totalUsers ?? users.length}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0a1628] border border-slate-800">
          <div className="text-xs text-slate-400">Code Submissions</div>
          <div className="text-2xl font-extrabold text-teal-400 font-['Outfit'] mt-1">
            {analytics?.totalSubmissions ?? 0}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0a1628] border border-slate-800">
          <div className="text-xs text-slate-400">Active Problems</div>
          <div className="text-2xl font-extrabold text-blue-400 font-['Outfit'] mt-1">
            {analytics?.totalProblems ?? 15}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0a1628] border border-slate-800">
          <div className="text-xs text-slate-400">Project Tasks Submitted</div>
          <div className="text-2xl font-extrabold text-purple-400 font-['Outfit'] mt-1">
            {submissions.length}
          </div>
        </div>
      </div>

      {/* TAB 1: PROJECT SUBMISSIONS REVIEW */}
      {activeTab === 'submissions' && (
        <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-base font-['Outfit']">
              Industry Project Task Submissions
            </h3>
            <span className="text-xs text-slate-400">Review PRs and award XP</span>
          </div>

          {submissions.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="pb-3 font-semibold">Student</th>
                    <th className="pb-3 font-semibold">Project Title</th>
                    <th className="pb-3 font-semibold">Repo / PR Link</th>
                    <th className="pb-3 font-semibold">Status</th>
                    <th className="pb-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {submissions.map((sub) => (
                    <tr key={sub._id} className="hover:bg-slate-800/30">
                      <td className="py-3 font-medium text-slate-200">
                        {sub.student?.name || 'Student'}
                        <div className="text-[10px] text-slate-500">{sub.student?.email}</div>
                      </td>
                      <td className="py-3 text-slate-300">
                        {sub.project?.title || 'Industry Project'}
                      </td>
                      <td className="py-3 font-mono">
                        <a
                          href={sub.repositoryUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-teal-400 hover:underline flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          View Code
                        </a>
                      </td>
                      <td className="py-3">
                        <StatusBadge status={sub.status} />
                      </td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => handleOpenReview(sub)}
                          className="btn-primary text-xs py-1 px-3 bg-purple-600 hover:bg-purple-500"
                        >
                          Review & Grade
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-12 text-center text-slate-400">
              <FolderGit2 className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <p className="text-xs">No project submissions pending review.</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: USER MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-base font-['Outfit']">
              Registered Accounts
            </h3>
            <span className="text-xs text-slate-400">Role assignment and access control</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="pb-3 font-semibold">User</th>
                  <th className="pb-3 font-semibold">Institution</th>
                  <th className="pb-3 font-semibold">Role</th>
                  <th className="pb-3 font-semibold">XP</th>
                  <th className="pb-3 font-semibold">Status</th>
                  <th className="pb-3 font-semibold text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-800/30">
                    <td className="py-3 font-medium text-slate-200">
                      {u.name}
                      <div className="text-[10px] text-slate-500">{u.email}</div>
                    </td>
                    <td className="py-3 text-slate-300">{u.institution || '—'}</td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          u.role === 'ADMIN'
                            ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 font-mono text-teal-400 font-semibold">{u.xp || 0}</td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] ${u.isActive !== false ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {u.isActive !== false ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-3 text-right space-x-2">
                      <button
                        onClick={() => handleToggleUserRole(u._id, u.role)}
                        className="text-[11px] text-purple-400 hover:underline"
                      >
                        Make {u.role === 'ADMIN' ? 'Student' : 'Admin'}
                      </button>
                      <button
                        onClick={() => handleToggleUserActive(u._id, u.isActive !== false)}
                        className="text-[11px] text-slate-400 hover:underline"
                      >
                        {u.isActive !== false ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PLATFORM TELEMETRY */}
      {activeTab === 'analytics' && (
        <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 space-y-4">
          <h3 className="font-bold text-white text-base font-['Outfit']">Platform Telemetry & Engagement</h3>
          <p className="text-xs text-slate-400">
            Real-time insights across academic coding labs, debugging completions, and student velocity.
          </p>

          <div className="grid md:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1">
              <span className="text-slate-400">Success Rate on First Attempt</span>
              <div className="text-xl font-bold text-white font-mono">{analytics?.acceptanceRate || '68%'}</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1">
              <span className="text-slate-400">Average Time Spent on Bugs</span>
              <div className="text-xl font-bold text-amber-400 font-mono">14.2 mins</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1">
              <span className="text-slate-400">AI Mentor Queries Handled</span>
              <div className="text-xl font-bold text-purple-400 font-mono">120+</div>
            </div>
          </div>
        </div>
      )}

      {/* Review Grade Modal */}
      {reviewModalOpen && selectedSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#0a1628] border border-slate-700 shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-bold text-white text-base font-['Outfit']">
                Evaluate Task: {selectedSub.project?.title}
              </h3>
              <button onClick={() => setReviewModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleConfirmReview} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Evaluation Verdict:</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setReviewStatus('COMPLETED')}
                    className={`py-2 rounded-lg font-semibold border ${
                      reviewStatus === 'COMPLETED'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    Approve (Completed)
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewStatus('REVISION_REQUESTED')}
                    className={`py-2 rounded-lg font-semibold border ${
                      reviewStatus === 'REVISION_REQUESTED'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    Request Revision
                  </button>
                </div>
              </div>

              {reviewStatus === 'COMPLETED' && (
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Experience Points (XP) to Award:</label>
                  <input
                    type="number"
                    value={xpAwarded}
                    onChange={(e) => setXpAwarded(Number(e.target.value))}
                    className="input font-mono"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Mentor Feedback & Suggestions:</label>
                <textarea
                  rows={4}
                  required
                  value={reviewFeedback}
                  onChange={(e) => setReviewFeedback(e.target.value)}
                  placeholder="Provide constructive feedback on architectural choices, clean code, error handling..."
                  className="input"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(false)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reviewing}
                  className="btn-primary text-xs bg-purple-600 hover:bg-purple-500"
                >
                  {reviewing ? 'Saving Evaluation...' : 'Submit Evaluation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
