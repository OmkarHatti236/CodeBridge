import React, { useState } from 'react';
import { aiService, type CodeReviewResult } from '../services/aiService';
import Editor from '@monaco-editor/react';
import {
  Bot,
  Sparkles,
  BookOpen,
  Code2,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  ArrowRight,
  Send,
  Loader2,
  Cpu
} from 'lucide-react';
import toast from 'react-hot-toast';

export const AIMentorPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'review' | 'explain' | 'recommend'>('review');

  // Code Review State
  const [reviewCode, setReviewCode] = useState(
    `// Paste any function or class to get a senior software engineer audit\nfunction processOrders(orders) {\n  let total = 0;\n  for (let i = 0; i < orders.length; i++) {\n    for (let j = 0; j < orders[i].items.length; j++) {\n      total += orders[i].items[j].price;\n    }\n  }\n  return total;\n}`
  );
  const [language, setLanguage] = useState('javascript');
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewResult, setReviewResult] = useState<CodeReviewResult | null>(null);

  // Concept Explainer State
  const [explainCode, setExplainCode] = useState('');
  const [level, setLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('intermediate');
  const [explainLoading, setExplainLoading] = useState(false);
  const [explainResult, setExplainResult] = useState<any | null>(null);

  // Recommendations State
  const [recsLoading, setRecsLoading] = useState(false);
  const [recommendations, setRecommendations] = useState<any | null>(null);

  const handleReview = async () => {
    if (!reviewCode.trim()) {
      toast.error('Please input some code to review');
      return;
    }
    setReviewLoading(true);
    try {
      const res = await aiService.reviewCode({
        code: reviewCode,
        language,
      });
      setReviewResult(res);
      toast.success('AI Audit completed');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Code review request failed');
    } finally {
      setReviewLoading(false);
    }
  };

  const handleExplain = async () => {
    if (!explainCode.trim()) {
      toast.error('Please enter a snippet or code concept');
      return;
    }
    setExplainLoading(true);
    try {
      const res = await aiService.explainCode({
        code: explainCode,
        language,
        level,
      });
      setExplainResult(res);
      toast.success('Explanation generated');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Explanation failed');
    } finally {
      setExplainLoading(false);
    }
  };

  const handleFetchRecommendations = async () => {
    setRecsLoading(true);
    try {
      const res = await aiService.getRecommendations();
      setRecommendations(res);
      toast.success('Personalized recommendations updated');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Could not fetch recommendations');
    } finally {
      setRecsLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <h1 className="text-2xl font-extrabold text-white font-['Outfit']">
              AI Senior Engineering Mentor
            </h1>
          </div>
          <p className="text-xs text-slate-400">
            Automated code quality auditing, architectural breakdown, and tailored learning guidance.
          </p>
        </div>

        {/* Tab Toggle */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
          <button
            onClick={() => setActiveTab('review')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === 'review'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            Code Auditor
          </button>

          <button
            onClick={() => setActiveTab('explain')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === 'explain'
                ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Deep Explainer
          </button>

          <button
            onClick={() => {
              setActiveTab('recommend');
              if (!recommendations) handleFetchRecommendations();
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === 'recommend'
                ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Skill Roadmap
          </button>
        </div>
      </div>

      {/* TAB 1: CODE REVIEW */}
      {activeTab === 'review' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Input Editor (6 cols) */}
          <div className="lg:col-span-6 space-y-4">
            <div className="p-4 rounded-2xl bg-[#0a1628] border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white font-['Outfit']">Your Codebase Snippet</span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="input py-1 px-2.5 text-xs bg-slate-900 border-slate-700 w-auto font-mono text-teal-300"
                >
                  <option value="javascript">JavaScript</option>
                  <option value="python">Python</option>
                  <option value="java">Java</option>
                  <option value="cpp">C++</option>
                </select>
              </div>

              <div className="h-96 rounded-xl overflow-hidden border border-slate-800">
                <Editor
                  height="100%"
                  language={language}
                  theme="vs-dark"
                  value={reviewCode}
                  onChange={(val) => setReviewCode(val || '')}
                  options={{
                    fontSize: 13,
                    fontFamily: "'JetBrains Mono', Consolas, monospace",
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    lineNumbers: 'on',
                  }}
                />
              </div>

              <button
                onClick={handleReview}
                disabled={reviewLoading}
                className="w-full btn-primary justify-center py-2.5 bg-gradient-to-r from-purple-500 to-teal-500 hover:from-purple-400 hover:to-teal-400"
              >
                {reviewLoading ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Analyzing against production criteria...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Bot className="w-4 h-4" /> Run Senior Engineer Audit
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Right: Review Results (6 cols) */}
          <div className="lg:col-span-6">
            {reviewResult ? (
              <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 space-y-5 animate-in fade-in duration-200">
                <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                  <div>
                    <span className="text-xs text-slate-400">Engineering Score</span>
                    <div className="text-3xl font-extrabold text-white font-['Outfit']">
                      {reviewResult.overallScore} <span className="text-sm font-normal text-slate-400">/ 100</span>
                    </div>
                  </div>
                  <div className="text-right text-xs font-mono">
                    <div className="text-slate-400">Time Complexity: <span className="text-teal-400 font-bold">{reviewResult.complexity?.time}</span></div>
                    <div className="text-slate-400">Space Complexity: <span className="text-blue-400 font-bold">{reviewResult.complexity?.space}</span></div>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider mb-1.5">Executive Summary</h4>
                  <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/60 p-3.5 rounded-xl border border-slate-800">
                    {reviewResult.summary}
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/20 space-y-2">
                    <h5 className="font-bold text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> What Was Done Well
                    </h5>
                    <ul className="space-y-1 text-slate-300 text-[11px] list-disc pl-4">
                      {reviewResult.strengths?.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/20 space-y-2">
                    <h5 className="font-bold text-amber-400 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" /> Areas for Refactoring
                    </h5>
                    <ul className="space-y-1 text-slate-300 text-[11px] list-disc pl-4">
                      {reviewResult.weaknesses?.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {reviewResult.security && reviewResult.security.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-rose-950/20 border border-rose-500/20 text-xs space-y-2">
                    <h5 className="font-bold text-rose-400 flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4" /> Security & Vulnerability Watch
                    </h5>
                    <ul className="space-y-1 text-slate-300 text-[11px] list-disc pl-4">
                      {reviewResult.security.map((sec, idx) => (
                        <li key={idx}>{sec}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="h-full min-h-[350px] p-8 rounded-2xl bg-[#0a1628] border border-slate-800 flex flex-col items-center justify-center text-center space-y-3">
                <Bot className="w-12 h-12 text-slate-600" />
                <h3 className="font-bold text-white text-base font-['Outfit']">Ready for Evaluation</h3>
                <p className="text-xs text-slate-400 max-w-sm">
                  Paste any routine or function on the left and hit "Run Senior Engineer Audit" to evaluate readability, edge cases, and runtime efficiency.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DEEP EXPLAINER */}
      {activeTab === 'explain' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-2xl bg-[#0a1628] border border-slate-800 space-y-4 text-xs">
              <h3 className="font-bold text-white text-sm font-['Outfit']">Concept or Code to Explain</h3>
              
              <div>
                <label className="block text-slate-400 mb-1">Target Explanation Depth:</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setLevel(lvl)}
                      className={`py-1.5 rounded-lg font-semibold uppercase text-[10px] transition-colors ${
                        level === lvl
                          ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Snippet or Question:</label>
                <textarea
                  rows={8}
                  value={explainCode}
                  onChange={(e) => setExplainCode(e.target.value)}
                  placeholder="Paste complex recursive code, concurrency logic, or ask e.g.: Explain how Redis distributed locking works under network partitions."
                  className="input font-mono text-xs"
                />
              </div>

              <button
                onClick={handleExplain}
                disabled={explainLoading}
                className="w-full btn-primary justify-center py-2.5"
              >
                {explainLoading ? 'Generating breakdown...' : 'Explain in Detail'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            {explainResult ? (
              <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 space-y-5 text-xs animate-in fade-in duration-200">
                <h3 className="font-bold text-white text-sm font-['Outfit'] flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-teal-400" /> Architectural Breakdown
                </h3>

                <p className="text-slate-300 leading-relaxed bg-slate-900/60 p-4 rounded-xl border border-slate-800 whitespace-pre-line">
                  {explainResult.explanation}
                </p>

                {explainResult.keyConcepts && (
                  <div>
                    <h5 className="font-bold text-teal-400 text-xs mb-2">Core Concepts Mastered:</h5>
                    <div className="flex flex-wrap gap-2">
                      {explainResult.keyConcepts.map((kc: string, idx: number) => (
                        <span key={idx} className="px-2.5 py-1 rounded-md bg-teal-500/10 text-teal-300 border border-teal-500/20 text-[11px]">
                          ✓ {kc}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="h-full min-h-[350px] p-8 rounded-2xl bg-[#0a1628] border border-slate-800 flex flex-col items-center justify-center text-center space-y-3">
                <BookOpen className="w-12 h-12 text-slate-600" />
                <h3 className="font-bold text-white text-base font-['Outfit']">Deep Educational Insights</h3>
                <p className="text-xs text-slate-400 max-w-sm">
                  Select your depth level and enter any complex programming structure to receive an intuitive breakdown.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: RECOMMENDATIONS */}
      {activeTab === 'recommend' && (
        <div className="p-6 rounded-2xl bg-[#0a1628] border border-slate-800 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div>
              <h3 className="font-bold text-white text-base font-['Outfit']">
                Curated Engineering Roadmap
              </h3>
              <p className="text-xs text-slate-400">
                AI analyzes your problem solving history and recommends the highest ROI focus areas.
              </p>
            </div>
            <button
              onClick={handleFetchRecommendations}
              disabled={recsLoading}
              className="btn-secondary text-xs"
            >
              {recsLoading ? 'Analyzing...' : 'Refresh Suggestions'}
            </button>
          </div>

          {recommendations ? (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-teal-950/20 border border-teal-500/30 text-xs">
                <span className="font-bold text-teal-400 uppercase text-[10px]">Mentor Motivation</span>
                <p className="text-slate-200 mt-1 leading-relaxed">{recommendations.motivation}</p>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                  <h4 className="font-bold text-white text-xs uppercase tracking-wider mb-2">Recommended Focus Areas</h4>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {recommendations.focusAreas?.map((fa: string, i: number) => (
                      <li key={i} className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-teal-400"></span>
                        {fa}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                  <h4 className="font-bold text-white text-xs uppercase tracking-wider mb-2">Recommended Category</h4>
                  <p className="text-sm font-semibold text-teal-300">{recommendations.recommendedCategory}</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Mastering this domain will directly elevate your overall skill score to the next tier.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-slate-400">
              <Loader2 className="w-6 h-6 text-teal-400 animate-spin mx-auto mb-2" />
              <p className="text-xs">Generating your personalized roadmap...</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
