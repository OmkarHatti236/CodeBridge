import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CodeEditor } from '../components/common/CodeEditor';
import { debuggingService } from '../services/debuggingService';
import { DifficultyBadge } from '../components/common/DifficultyBadge';
import {
  Bug,
  Play,
  CheckCircle2,
  XCircle,
  HelpCircle,
  RotateCcw,
  Sparkles,
  ArrowRight,
  Loader2,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';
import toast from 'react-hot-toast';
import type { DebuggingExercise } from '../types';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

export const DebuggingArenaPage: React.FC = () => {
  const { theme } = useTheme();
  const { refreshUser } = useAuth();
  const { id } = useParams<{ id: string }>();
  const [exercise, setExercise] = useState<DebuggingExercise | null>(null);
  const [loading, setLoading] = useState(true);

  // Editor code
  const [code, setCode] = useState('');

  // Hints disclosure
  const [revealedHints, setRevealedHints] = useState<number[]>([]);

  // Testing & Submitting
  const [testing, setTesting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [testResult, setTestResult] = useState<any | null>(null);
  const [solved, setSolved] = useState(false);

  useEffect(() => {
    const fetchExercise = async () => {
      if (!id) return;
      setLoading(true);
      try {
        const data = await debuggingService.getExercise(id);
        setExercise(data);
        setCode(data.brokenCode || '');
      } catch (err) {
        toast.error('Failed to load debugging scenario');
      } finally {
        setLoading(false);
      }
    };

    fetchExercise();
  }, [id]);

  const handleRevealHint = (hintLevel: number) => {
    if (!revealedHints.includes(hintLevel)) {
      setRevealedHints([...revealedHints, hintLevel]);
      toast('Hint unlocked', { icon: '💡' });
    }
  };

  const handleReset = () => {
    if (exercise?.brokenCode) {
      setCode(exercise.brokenCode);
      toast.success('Reset to original broken code');
    }
  };

  const handleTestFix = async () => {
    if (!id || !exercise) return;
    setTesting(true);
    try {
      const res = await debuggingService.testFix(id, {
        code,
        language: exercise.language,
      });
      setTestResult(res);
      if (res.passed) {
        toast.success('All verification tests passed! You are ready to submit.');
      } else {
        toast.error(res.message || 'Fix failed one or more assertions');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Error executing test suite');
    } finally {
      setTesting(false);
    }
  };

  const handleSubmitFix = async () => {
    if (!id || !exercise) return;
    setSubmitting(true);
    try {
      const res = await debuggingService.submitFix(id, {
        code,
        language: exercise.language,
        hintsUsed: revealedHints.length,
      });

      if (res.isSolved) {
        setSolved(true);
        setTestResult({
          passed: true,
          message: res.message,
          testResults: res.testResults,
        });
        toast.success(res.xpAwarded > 0 ? `🎉 Bug Neutralized! +${res.xpAwarded} XP awarded!` : '🎉 All checks passed!');
        if (res.xpAwarded > 0) {
          void refreshUser();
        }
      } else {
        setTestResult({
          passed: false,
          message: res.message,
          testResults: res.testResults,
        });
        toast.error(res.message || 'Solution did not pass test verification');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Submission error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
        <p className="text-sm text-slate-400 font-mono">Loading broken code scenario...</p>
      </div>
    );
  }

  if (!exercise) {
    return (
      <div className="py-24 text-center">
        <h2 className="text-xl font-bold text-white">Exercise not found</h2>
        <Link to="/debugging" className="mt-4 btn-primary text-xs inline-flex">
          Back to Arena
        </Link>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col overflow-hidden bg-[#040d21]">
      {/* Top Workspace Header */}
      <div className="h-12 border-b border-slate-800 bg-[#0a1628] px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <Link to="/debugging" className="text-xs text-slate-400 hover:text-white transition-colors">
            ← Debugging Arena
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-xs font-bold text-white max-w-[200px] truncate">{exercise.title}</span>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-slate-800 text-slate-300">
            {exercise.language}
          </span>
          <DifficultyBadge difficulty={exercise.difficulty} />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleReset}
            title="Reset to original broken code"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleTestFix}
            disabled={testing || submitting}
            className="btn-secondary text-xs py-1 px-3 gap-1.5 bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <Play className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            {testing ? 'Testing Fix...' : 'Test Fix'}
          </button>

          <button
            onClick={handleSubmitFix}
            disabled={submitting || testing}
            className="btn-primary text-xs py-1 px-3 gap-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 shadow-md shadow-amber-500/20"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {submitting ? 'Verifying...' : 'Submit Resolution'}
          </button>
        </div>
      </div>

      {/* Split Pane: Left Scenario & Hints, Right Monaco Editor & Results */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left Column (5 cols) */}
        <div className="lg:col-span-5 border-r border-slate-800 overflow-y-auto p-6 space-y-6 bg-[#040d21]/60">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">
                Defect Diagnosis
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-[11px] text-teal-400 font-mono">+{exercise.xpReward} XP</span>
            </div>
            <h1 className="text-xl font-extrabold text-white font-['Outfit']">{exercise.title}</h1>
          </div>

          {/* Scenario description */}
          <div className="space-y-2 text-xs">
            <h4 className="font-bold text-slate-200 uppercase tracking-wider text-[11px]">Production Scenario</h4>
            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300 leading-relaxed">
              {exercise.scenario}
            </div>
          </div>

          {/* Expected vs Actual behavior */}
          <div className="space-y-2 text-xs">
            <h4 className="font-bold text-slate-200 uppercase tracking-wider text-[11px]">Expected Behavior</h4>
            <div className="p-3 rounded-xl bg-emerald-950/15 border border-emerald-500/20 text-emerald-300 font-mono text-[11px]">
              {exercise.expectedBehavior}
            </div>
          </div>

          {/* Progressive Hints Accordion */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-200 uppercase tracking-wider text-[11px]">
                Progressive Hint System
              </h4>
              <span className="text-[10px] text-slate-400">
                {revealedHints.length} of {exercise.hints?.length || 0} unlocked
              </span>
            </div>

            <div className="space-y-2">
              {exercise.hints?.map((hint) => {
                const isUnlocked = revealedHints.includes(hint.level);
                return (
                  <div
                    key={hint.level}
                    className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-300">
                        Level {hint.level} Clue
                      </span>
                      {!isUnlocked ? (
                        <button
                          onClick={() => handleRevealHint(hint.level)}
                          className="text-[11px] font-semibold text-amber-400 hover:text-amber-300"
                        >
                          Unlock Hint
                        </button>
                      ) : (
                        <span className="text-[10px] text-emerald-400 font-bold uppercase">Revealed</span>
                      )}
                    </div>
                    {isUnlocked && (
                      <p className="text-xs text-slate-300 leading-relaxed border-t border-slate-800 pt-2">
                        {hint.content}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Code Editor + Test Results Drawer (7 cols) */}
        <div className="lg:col-span-7 flex flex-col h-full overflow-hidden">
          {/* Editor */}
          <div className="h-[65%] border-b border-slate-800 relative">
            <CodeEditor
              height="100%"
              language={exercise.language === 'javascript' ? 'javascript' : exercise.language === 'python' ? 'python' : 'plaintext'}
              theme={theme === 'light' ? 'light' : 'vs-dark'}
              value={code}
              onChange={(value) => setCode(value || '')}
              options={{
                tabSize: 2,
              }}
            />
          </div>

          {/* Test verification drawer */}
          <div className="h-[35%] p-4 bg-[#081224] overflow-y-auto space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-sans font-bold text-slate-300 text-xs uppercase tracking-wider">
                Verification Test Suite
              </span>
              {testResult && (
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                    testResult.passed
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : 'bg-rose-500/20 text-rose-400'
                  }`}
                >
                  {testResult.passed ? 'ALL CHECKS PASSED' : 'CHECKS FAILED'}
                </span>
              )}
            </div>

            {testResult ? (
              <div className="space-y-2">
                <div
                  className={`p-3 rounded-lg border ${
                    testResult.passed
                      ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'
                      : 'bg-rose-950/20 border-rose-500/30 text-rose-300'
                  }`}
                >
                  <p className="font-sans font-semibold mb-2">{testResult.message}</p>
                  {Array.isArray(testResult.testResults) && testResult.testResults.length > 0 ? (
                    <div className="space-y-2">
                      {testResult.testResults.map((tr: any, idx: number) => (
                        <div
                          key={idx}
                          className={`p-2 rounded border text-[11px] ${
                            tr.passed
                              ? 'bg-emerald-950/30 border-emerald-500/20 text-emerald-200'
                              : 'bg-rose-950/30 border-rose-500/20 text-rose-200'
                          }`}
                        >
                          <div className="font-sans font-bold mb-1">
                            {tr.passed ? '✓' : '✗'} Case {idx + 1}: {tr.input}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="text-slate-400">Expected:</span>
                              <pre className="bg-black/40 p-1 rounded mt-0.5 text-teal-300 whitespace-pre-wrap">{tr.expectedOutput}</pre>
                            </div>
                            <div>
                              <span className="text-slate-400">Actual:</span>
                              <pre className="bg-black/40 p-1 rounded mt-0.5 text-slate-200 whitespace-pre-wrap">{tr.actualOutput || '(no output)'}</pre>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : testResult.details ? (
                    <pre className="text-[11px] bg-black/40 p-2 rounded mt-1 overflow-x-auto">
                      {typeof testResult.details === 'string'
                        ? testResult.details
                        : JSON.stringify(testResult.details, null, 2)}
                    </pre>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="py-6 text-center text-slate-500 font-sans">
                <p>Click "Test Fix" to run regression tests against your patched code.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
