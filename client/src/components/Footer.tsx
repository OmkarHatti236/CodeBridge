import React from 'react';
import { Link } from 'react-router-dom';
import { Code2, Heart, ExternalLink, ShieldAlert, Cpu } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-slate-800/80 bg-[#040d21] text-slate-400 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {/* Brand Col */}
          <div className="md:col-span-1 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-teal-500/20 border border-teal-500/40 flex items-center justify-center">
                <Code2 className="w-4 h-4 text-teal-400" />
              </div>
              <span className="font-extrabold text-lg text-white font-['Outfit']">
                Code<span className="text-teal-400">Bridge</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Bridging the gap between academic programming and industry software engineering with real-world scenarios, testing rigor, and AI mentorship.
            </p>
            <div className="flex items-center gap-2 text-[11px] text-teal-400/90 font-mono">
              <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse"></span>
              All Systems Operational
            </div>
          </div>

          {/* Quick Pillars */}
          <div>
            <h4 className="font-semibold text-slate-200 text-xs uppercase tracking-wider mb-3">Core Pillars</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/problems" className="hover:text-teal-400 transition-colors">Practical Coding Lab</Link>
              </li>
              <li>
                <Link to="/debugging" className="hover:text-teal-400 transition-colors">Debugging Arena</Link>
              </li>
              <li>
                <Link to="/projects" className="hover:text-teal-400 transition-colors">Industry Micro-Projects</Link>
              </li>
              <li>
                <Link to="/ai-mentor" className="hover:text-teal-400 transition-colors">AI Code Review & Mentor</Link>
              </li>
            </ul>
          </div>

          {/* Technology Stack */}
          <div>
            <h4 className="font-semibold text-slate-200 text-xs uppercase tracking-wider mb-3">Tech Architecture</h4>
            <ul className="space-y-2 text-xs text-slate-400 font-mono">
              <li className="flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-blue-400" /> React 19 + TypeScript + Vite
              </li>
              <li className="flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-green-400" /> Node.js + Express + MongoDB
              </li>
              <li className="flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-yellow-400" /> Monaco Editor + Judge0 API
              </li>
              <li className="flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-purple-400" /> Google Gemini / OpenAI Mentorship
              </li>
            </ul>
          </div>

          {/* Academic Info */}
          <div>
            <h4 className="font-semibold text-slate-200 text-xs uppercase tracking-wider mb-3">MCA Capstone Project</h4>
            <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 text-xs space-y-1.5">
              <p className="text-slate-300 font-medium">MCA Final Year Major Project</p>
              <p className="text-slate-400 text-[11px]">Academic Year 2025–2026</p>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                Focused on improving graduate employablity through practical coding rigor.
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-800/80 pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-3">
          <p>© {new Date().getFullYear()} CodeBridge Platform. Crafted for modern software engineers.</p>
          <div className="flex items-center gap-4 text-slate-400">
            <span>Built with clean architecture & production standards</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
