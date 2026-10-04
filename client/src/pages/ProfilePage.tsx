import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import {
  User as UserIcon,
  Building,
  Award,
  Flame,
  CheckCircle2,
  Edit2,
  Save,
  Calendar,
  Sparkles,
  ShieldCheck,
  Code2
} from 'lucide-react';
import toast from 'react-hot-toast';

export const ProfilePage: React.FC = () => {
  const { user, updateUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [institution, setInstitution] = useState(user?.institution || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await authService.updateProfile({ name, institution, bio });
      updateUser(updated);
      setEditing(false);
      toast.success('Profile updated successfully');
    } catch (err: any) {
      toast.error('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const userXp = user?.xp || 0;
  const level = Math.floor(userXp / 500) + 1;

  // Skills mapping
  const skillsList = [
    { label: 'Problem Solving', value: user?.skills?.problemSolving ?? 50 },
    { label: 'Programming Fundamentals', value: user?.skills?.programmingFundamentals ?? 60 },
    { label: 'Data Structures', value: user?.skills?.dataStructures ?? 45 },
    { label: 'Algorithms & Complexity', value: user?.skills?.algorithms ?? 40 },
    { label: 'Production Debugging', value: user?.skills?.debugging ?? 55 },
    { label: 'Code Quality & Clean Code', value: user?.skills?.codeQuality ?? 50 },
    { label: 'Project Development', value: user?.skills?.projectDevelopment ?? 35 },
    { label: 'API Development', value: user?.skills?.apiDevelopment ?? 40 },
    { label: 'Database Fundamentals', value: user?.skills?.databaseFundamentals ?? 40 },
    { label: 'Collaboration & Git', value: user?.skills?.collaboration ?? 50 },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Profile Header Card */}
      <div className="p-6 sm:p-8 rounded-2xl bg-[#0a1628] border border-slate-800 shadow-xl relative">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-teal-500 to-blue-500 flex items-center justify-center text-3xl font-extrabold text-white shadow-xl shadow-teal-500/20">
              {user?.avatar ? (
                <img src={user.avatar} alt={user?.name} className="w-full h-full rounded-2xl object-cover" />
              ) : (
                user?.name?.charAt(0).toUpperCase() || 'U'
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 mb-1">
                <h1 className="text-2xl font-extrabold text-white font-['Outfit']">{user?.name}</h1>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-teal-500/15 text-teal-300 border border-teal-500/30">
                  {user?.role}
                </span>
              </div>
              <p className="text-xs text-slate-400 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-slate-500" />
                {user?.institution || 'Institution Not Specified'}
              </p>
              <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                Member since {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : '2026'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-center min-w-[90px]">
              <div className="text-xs text-slate-400">Level</div>
              <div className="text-xl font-extrabold text-teal-400 font-['Outfit']">{level}</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-center min-w-[90px]">
              <div className="text-xs text-slate-400">Total XP</div>
              <div className="text-xl font-extrabold text-white font-['Outfit']">{userXp}</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-center min-w-[90px]">
              <div className="text-xs text-slate-400">Streak</div>
              <div className="text-xl font-extrabold text-amber-400 font-['Outfit']">{user?.streak || 0}d</div>
            </div>

            <button
              onClick={() => setEditing(!editing)}
              className="btn-secondary text-xs py-2 px-3 self-center"
            >
              <Edit2 className="w-3.5 h-3.5" />
              {editing ? 'Cancel' : 'Edit Profile'}
            </button>
          </div>
        </div>

        {/* Edit Form */}
        {editing && (
          <form onSubmit={handleSaveProfile} className="mt-6 pt-6 border-t border-slate-800 space-y-4 text-xs">
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Institution / College</label>
                <input
                  type="text"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  className="input"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-300 mb-1">Bio / Career Goal</label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Aspiring backend engineer focusing on distributed systems and clean code..."
                className="input"
              />
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="btn-primary text-xs">
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Profile Changes'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Bio section if exists and not editing */}
      {!editing && user?.bio && (
        <div className="p-4 rounded-xl bg-[#0a1628] border border-slate-800 text-xs text-slate-300">
          <span className="font-semibold text-slate-400 block mb-1">About Student:</span>
          {user.bio}
        </div>
      )}

      {/* Skills Matrix */}
      <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="font-bold text-white text-base font-['Outfit']">
              Industry Competency Portfolio
            </h3>
            <p className="text-xs text-slate-400">
              Evaluated across 10 software engineering dimensions based on automated test runs & reviews.
            </p>
          </div>
          <Sparkles className="w-5 h-5 text-teal-400" />
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {skillsList.map((skill) => (
            <div key={skill.label} className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-200">{skill.label}</span>
                <span className="text-teal-400 font-mono">{skill.value} / 100</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-teal-500 to-blue-500 rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, skill.value)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
