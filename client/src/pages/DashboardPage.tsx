import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { analyticsService } from '../services/analyticsService';
import {
  Award,
  Flame,
  Terminal,
  Bug,
  FolderGit2,
  Bot,
  ArrowRight,
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  Sparkles,
  Loader2
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar
} from 'recharts';
import { StatusBadge } from '../components/common/StatusBadge';
import type { DashboardStats, SkillDataPoint, WeeklyDataPoint } from '../types';

export const DashboardPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [weeklyActivity, setWeeklyActivity] = useState<WeeklyDataPoint[]>([]);
  const [skills, setSkills] = useState<SkillDataPoint[]>([]);
  const [recentSubmissions, setRecentSubmissions] = useState<any[]>([]);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [data] = await Promise.all([
          analyticsService.getDashboard(),
          refreshUser(),
        ]);
        setStats(data.stats);
        setWeeklyActivity(data.weeklyActivity || []);
        setSkills(data.skills || []);
        setRecentSubmissions(data.recentSubmissions || []);
      } catch (err) {
        console.error('Failed to load dashboard:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [refreshUser]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-teal-400 animate-spin" />
        <p className="text-sm text-slate-400 font-mono">Loading your engineering headquarters...</p>
      </div>
    );
  }

  // Calculate student level based on XP (every 500 XP is 1 level)
  const userXp = stats?.xp ?? user?.xp ?? 0;
  const level = Math.floor(userXp / 500) + 1;
  const xpCurrentLevel = userXp % 500;
  const xpProgress = Math.min(100, Math.round((xpCurrentLevel / 500) * 100));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Welcome Banner */}
      <div className="dark-banner p-6 sm:p-8 rounded-2xl bg-gradient-to-r from-[#0a1628] via-[#0f2042] to-[#0a1628] border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">
                Level {level} Engineer
              </span>
              {user?.institution && (
                <span className="text-xs text-slate-400 font-medium">
                  {user.institution}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-['Outfit']">
              Welcome back, {user?.name || 'Engineer'}!
            </h1>
            <p className="text-sm text-slate-300 mt-1 max-w-xl">
              You're on track to master production software readiness. Continue tackling real coding problems, debugging broken code, and building microservices.
            </p>

            {/* XP progress bar */}
            <div className="mt-4 max-w-md">
              <div className="flex justify-between text-xs font-semibold mb-1 text-slate-300">
                <span>XP Progress to Level {level + 1}</span>
                <span className="text-teal-400">{xpCurrentLevel} / 500 XP</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-teal-500 to-blue-500 rounded-full transition-all duration-500"
                  style={{ width: `${xpProgress}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link to="/problems" className="btn-primary text-sm shadow-lg shadow-teal-500/20">
              <Terminal className="w-4 h-4" /> Practice Coding
            </Link>
            <Link to="/debugging" className="btn-secondary text-sm">
              <Bug className="w-4 h-4 text-amber-400" /> Hunt Bugs
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Stat 1: Total XP */}
        <div className="p-5 rounded-xl bg-[#0a1628] border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 shrink-0">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white font-['Outfit']">{userXp}</div>
            <div className="text-xs text-slate-400 font-medium">Total Experience (XP)</div>
          </div>
        </div>

        {/* Stat 2: Daily Streak */}
        <div className="p-5 rounded-xl bg-[#0a1628] border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
            <Flame className="w-6 h-6 fill-amber-400" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white font-['Outfit']">{stats?.streak ?? user?.streak ?? 0} Days</div>
            <div className="text-xs text-slate-400 font-medium">Daily Streak</div>
          </div>
        </div>

        {/* Stat 3: Coding Lab Solved */}
        <div className="p-5 rounded-xl bg-[#0a1628] border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
            <Terminal className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white font-['Outfit']">
              {stats?.acceptedSubmissions || 0}
              <span className="text-xs font-normal text-slate-400 ml-1.5">
                ({stats?.successRate || 0}%)
              </span>
            </div>
            <div className="text-xs text-slate-400 font-medium">Problems Solved</div>
          </div>
        </div>

        {/* Stat 4: Debugging Fixes */}
        <div className="p-5 rounded-xl bg-[#0a1628] border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
            <Bug className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-white font-['Outfit']">{stats?.debugSolved || 0}</div>
            <div className="text-xs text-slate-400 font-medium">Bugs Neutralized</div>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Weekly Activity Bar Chart */}
        <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-white text-base font-['Outfit']">Weekly Activity Velocity</h3>
              <p className="text-xs text-slate-400">Problems solved and bug fixes over the last 7 days</p>
            </div>
            <TrendingUp className="w-5 h-5 text-teal-400" />
          </div>

          <div className="h-64 w-full">
            {weeklyActivity.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyActivity}>
                  <XAxis dataKey="day" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f2042',
                      borderColor: '#1e3a6e',
                      borderRadius: '8px',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="problems" name="Problems" fill="#14b8a6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="debugs" name="Debugging" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Solve coding problems to populate your weekly activity curve.
              </div>
            )}
          </div>
        </div>

        {/* Skill Competency Radar */}
        <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-white text-base font-['Outfit']">Engineering Competency Radar</h3>
              <p className="text-xs text-slate-400">10 core industry-evaluated skill dimensions</p>
            </div>
            <Sparkles className="w-5 h-5 text-purple-400" />
          </div>

          <div className="h-64 w-full">
            {skills.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={skills}>
                  <PolarGrid stroke="#1e293b" />
                  <PolarAngleAxis dataKey="label" stroke="#94a3b8" fontSize={10} />
                  <PolarRadiusAxis stroke="#334155" angle={30} domain={[0, 100]} />
                  <Radar
                    name="Skill Level"
                    dataKey="value"
                    stroke="#14b8a6"
                    fill="#14b8a6"
                    fillOpacity={0.4}
                  />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Skills will dynamically calibrate as you complete exercises.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Submissions Feed */}
      <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-white text-base font-['Outfit']">Recent Problem Submissions</h3>
            <p className="text-xs text-slate-400">Your latest attempts in the Coding Lab</p>
          </div>
          <Link to="/problems" className="text-xs font-semibold text-teal-400 hover:text-teal-300 flex items-center gap-1">
            Browse All Problems <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentSubmissions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="pb-3 font-semibold">Problem Title</th>
                  <th className="pb-3 font-semibold">Status</th>
                  <th className="pb-3 font-semibold">Language</th>
                  <th className="pb-3 font-semibold">Test Cases</th>
                  <th className="pb-3 font-semibold">XP Gained</th>
                  <th className="pb-3 font-semibold text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {recentSubmissions.map((sub) => (
                  <tr key={sub._id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 font-medium text-slate-200">
                      <Link to={`/problems/${sub.problem?._id || sub.problem}`} className="hover:text-teal-400 transition-colors">
                        {sub.problem?.title || 'Coding Problem'}
                      </Link>
                    </td>
                    <td className="py-3">
                      <StatusBadge status={sub.status} />
                    </td>
                    <td className="py-3 font-mono text-slate-400 uppercase">{sub.language}</td>
                    <td className="py-3 text-slate-300">
                      {sub.passedCount} / {sub.totalCount} passed
                    </td>
                    <td className="py-3 font-semibold">
                      {sub.xpAwarded > 0 ? (
                        <span className="text-teal-400">+{sub.xpAwarded} XP</span>
                      ) : sub.status === 'ACCEPTED' ? (
                        <span
                          className="text-slate-400 font-medium"
                          title="XP is awarded once per problem on your first accepted solution"
                        >
                          Already earned
                        </span>
                      ) : (
                        <span className="text-slate-500 font-normal">—</span>
                      )}
                    </td>
                    <td className="py-3 text-right text-slate-500">
                      {new Date(sub.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12 text-center text-slate-400 space-y-3">
            <Terminal className="w-10 h-10 text-slate-600 mx-auto" />
            <p className="text-sm">No code submissions logged yet.</p>
            <Link to="/problems" className="btn-primary text-xs inline-flex">
              Solve Your First Problem
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
