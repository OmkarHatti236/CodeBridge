import React from 'react';
import { Link } from 'react-router-dom';
import {
  Code2,
  Terminal,
  Bug,
  FolderGit2,
  Bot,
  Zap,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  TrendingUp,
  Cpu
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  return (
    <div className="space-y-24 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-20 md:pt-24 md:pb-28">
        {/* Glow ambient background */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-gradient-to-tr from-teal-500/20 to-blue-500/20 blur-[130px] rounded-full pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          {/* Top pill badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-300 text-xs font-semibold mb-8 animate-in fade-in duration-300">
            <Sparkles className="w-3.5 h-3.5 text-teal-400" />
            <span>Bridging Academic Syllabi to High-Standard Software Engineering</span>
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold text-white tracking-tight font-['Outfit'] max-w-4xl mx-auto leading-tight">
            Stop Just Memorizing Algorithms. <br className="hidden sm:inline" />
            <span className="gradient-text">Build Production Instincts.</span>
          </h1>

          <p className="mt-6 text-lg sm:text-xl text-slate-300 max-w-2xl mx-auto font-normal leading-relaxed">
            CodeBridge is an AI-powered practical training platform designed for MCA and CS students to master real-world codebases, interactive debugging, modular software projects, and automated AI code reviews.
          </p>

          {/* Action CTAs */}
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/register"
              className="btn-primary text-base px-8 py-3.5 shadow-xl shadow-teal-500/25 hover:shadow-teal-500/40 w-full sm:w-auto text-center"
            >
              Start Practicing Free
              <ArrowRight className="w-4 h-4 ml-1" />
            </Link>
            <Link
              to="/problems"
              className="btn-secondary text-base px-8 py-3.5 w-full sm:w-auto text-center flex items-center justify-center gap-2"
            >
              <Terminal className="w-4 h-4 text-teal-400" />
              Explore Coding Lab
            </Link>
          </div>

          {/* Highlights bar */}
          <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto text-left">
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
              <div className="text-2xl font-bold text-white font-['Outfit']">15+</div>
              <div className="text-xs text-slate-400 mt-1">Industrial Coding Labs</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
              <div className="text-2xl font-bold text-teal-400 font-['Outfit']">8</div>
              <div className="text-xs text-slate-400 mt-1">Broken Production Arenas</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
              <div className="text-2xl font-bold text-blue-400 font-['Outfit']">4</div>
              <div className="text-xs text-slate-400 mt-1">Multi-Phase Industry Projects</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
              <div className="text-2xl font-bold text-purple-400 font-['Outfit']">24/7</div>
              <div className="text-xs text-slate-400 mt-1">AI Senior Engineering Mentor</div>
            </div>
          </div>
        </div>
      </section>

      {/* College vs Industry Gap Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-xs font-bold text-teal-400 uppercase tracking-widest">The Dilemma</h2>
          <p className="mt-2 text-3xl font-extrabold text-white font-['Outfit']">
            Why 80% of College Coders Struggle in Tech Interviews
          </p>
          <p className="mt-3 text-slate-400 text-sm">
            Academic courses focus on basic syntax and isolated algorithms. Industry hiring tests real system debugging, edge cases, and code maintainability.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Traditional Academic Training */}
          <div className="p-6 sm:p-8 rounded-2xl bg-rose-950/10 border border-rose-500/20">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center font-bold">
                ✕
              </div>
              <h3 className="text-xl font-bold text-white font-['Outfit']">Academic Status Quo</h3>
            </div>
            <ul className="space-y-4 text-sm text-slate-300">
              <li className="flex items-start gap-3">
                <span className="text-rose-400 mt-0.5 font-bold">•</span>
                <span>Isolated single-file scripts with zero automated edge-case testing.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-rose-400 mt-0.5 font-bold">•</span>
                <span>Memorizing bubble sort without understanding real-time I/O or Big-O tradeoffs.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-rose-400 mt-0.5 font-bold">•</span>
                <span>Never taught how to step into a debugger or diagnose race conditions and memory leaks.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-rose-400 mt-0.5 font-bold">•</span>
                <span>No code review feedback on maintainability, naming conventions, or vulnerabilities.</span>
              </li>
            </ul>
          </div>

          {/* CodeBridge Training */}
          <div className="p-6 sm:p-8 rounded-2xl bg-teal-950/20 border border-teal-500/30 shadow-xl shadow-teal-950/40 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-3 bg-teal-500/20 text-teal-300 text-xs font-bold rounded-bl-xl border-l border-b border-teal-500/30">
              The CodeBridge Way
            </div>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center font-bold">
                <CheckCircle2 className="w-6 h-6 text-teal-400" />
              </div>
              <h3 className="text-xl font-bold text-white font-['Outfit']">Industry Readiness Engine</h3>
            </div>
            <ul className="space-y-4 text-sm text-slate-200">
              <li className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-teal-400 mt-1 shrink-0" />
                <span>Monaco IDE with automated hidden test suites and strict execution constraints.</span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-teal-400 mt-1 shrink-0" />
                <span>Interactive Debugging Arena: Diagnose real buggy production code with progressive hints.</span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-teal-400 mt-1 shrink-0" />
                <span>Multi-phase industry micro-projects with Git repositories and PR reviews.</span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-teal-400 mt-1 shrink-0" />
                <span>Instant AI Senior Engineer review analyzing Clean Code, Big-O, and Security flaws.</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 4 Core Pillars Detailed Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-xs font-bold text-teal-400 uppercase tracking-widest">Platform Architecture</h2>
          <p className="mt-2 text-3xl font-extrabold text-white font-['Outfit']">
            Four Pillars of Practical Competence
          </p>
          <p className="mt-3 text-slate-400 text-sm">
            Engineered from ground up to take you from syntax student to hireable engineer.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Card 1 */}
          <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 hover:border-teal-500/40 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 mb-5 group-hover:scale-110 transition-transform">
              <Terminal className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white font-['Outfit'] mb-2">Coding Lab</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Real-world challenges across Python, JavaScript, Java, and C++. Full VS Code (Monaco) editing experience with instantaneous test results.
            </p>
            <Link to="/problems" className="inline-flex items-center text-xs font-semibold text-teal-400 hover:text-teal-300">
              Solve Problems <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>

          {/* Card 2 */}
          <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 hover:border-amber-500/40 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-5 group-hover:scale-110 transition-transform">
              <Bug className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white font-['Outfit'] mb-2">Debugging Arena</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Step into messy, bug-ridden codebases. Find off-by-one errors, memory leaks, and broken async promises under realistic scenarios.
            </p>
            <Link to="/debugging" className="inline-flex items-center text-xs font-semibold text-amber-400 hover:text-amber-300">
              Hunt Real Bugs <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>

          {/* Card 3 */}
          <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 hover:border-blue-500/40 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-5 group-hover:scale-110 transition-transform">
              <FolderGit2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white font-['Outfit'] mb-2">Industry Micro-Projects</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Real microservices, RBAC APIs, and log monitoring pipelines divided into task roadmaps with acceptance criteria checklists.
            </p>
            <Link to="/projects" className="inline-flex items-center text-xs font-semibold text-blue-400 hover:text-blue-300">
              Build Projects <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>

          {/* Card 4 */}
          <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 hover:border-purple-500/40 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 mb-5 group-hover:scale-110 transition-transform">
              <Bot className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white font-['Outfit'] mb-2">AI Mentor & Review</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Receive automated code quality scoring, Big-O complexity estimates, security audits, and step-by-step conceptual walkthroughs.
            </p>
            <Link to="/ai-mentor" className="inline-flex items-center text-xs font-semibold text-purple-400 hover:text-purple-300">
              Consult Mentor <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>
        </div>
      </section>

      {/* Call to action card */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="dark-banner rounded-3xl p-8 sm:p-12 bg-gradient-to-r from-teal-900/40 via-[#0a1628] to-blue-900/40 border border-teal-500/30 text-center relative overflow-hidden">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white font-['Outfit'] mb-4">
            Ready to upgrade from classroom code to production engineering?
          </h2>
          <p className="text-slate-300 max-w-xl mx-auto text-sm sm:text-base mb-8">
            Create your account today, verify with your academic institution, and start earning verified skill milestones.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/register" className="btn-primary text-base px-8 py-3.5 shadow-xl shadow-teal-500/20">
              Create Student Account
            </Link>
            <Link to="/login" className="btn-secondary text-base px-8 py-3.5">
              Sign In with Demo Account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
