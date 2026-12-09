import { z } from 'zod';
import axios from 'axios';
import CodingProblem from '../models/CodingProblem.js';
import Submission from '../models/Submission.js';
import User from '../models/User.js';
import LearningActivity from '../models/LearningActivity.js';
import { AppError } from '../utils/AppError.js';
import { config } from '../config/index.js';
import { checkAndAwardAchievements } from '../services/achievementService.js';
import { executeCodeLocally, runProblemTestCase, wrapProblemDriver } from '../utils/localRunner.js';

// Judge0 language IDs
const LANGUAGE_IDS = {
  python: 71,
  javascript: 63,
  java: 62,
  cpp: 54,
};

const runSchema = z.object({
  code: z.string().min(1, 'Code is required').max(50000),
  language: z.enum(['python', 'javascript', 'java', 'cpp']),
  stdin: z.string().optional().default(''),
  input: z.string().optional(),
  problemId: z.string().optional(),
});

const submitSchema = z.object({
  code: z.string().min(1, 'Code is required').max(50000),
  language: z.enum(['python', 'javascript', 'java', 'cpp']),
  problemId: z.string(),
});

const isJudge0Configured = () =>
  Boolean(config.judge0.apiUrl && config.judge0.apiKey);

const judge0Headers = () => ({
  'X-RapidAPI-Host': new URL(config.judge0.apiUrl).host,
  'X-RapidAPI-Key': config.judge0.apiKey,
  'Content-Type': 'application/json',
});

const submitToJudge0 = async (code, languageId, stdin) => {
  const response = await axios.post(
    `${config.judge0.apiUrl}/submissions?base64_encoded=false&wait=true`,
    {
      source_code: code,
      language_id: languageId,
      stdin: stdin || '',
      cpu_time_limit: 5,
      memory_limit: 256000,
    },
    { headers: judge0Headers(), timeout: 30000 }
  );
  return response.data;
};

const mapJudge0Status = (statusId) => {
  const MAP = {
    1: 'PENDING',
    2: 'RUNNING',
    3: 'ACCEPTED',
    4: 'WRONG_ANSWER',
    5: 'TIME_LIMIT_EXCEEDED',
    6: 'COMPILATION_ERROR',
    7: 'RUNTIME_ERROR',
    8: 'RUNTIME_ERROR',
    9: 'RUNTIME_ERROR',
    10: 'RUNTIME_ERROR',
    11: 'RUNTIME_ERROR',
    12: 'MEMORY_LIMIT_EXCEEDED',
    13: 'FAILED',
    14: 'FAILED',
  };
  return MAP[statusId] || 'FAILED';
};

// POST /api/v1/code/run
export const runCode = async (req, res, next) => {
  try {
    const parsed = runSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.errors[0].message, 400));
    }

    const { code, language, problemId } = parsed.data;
    const stdin = parsed.data.stdin || parsed.data.input || '';

    let executableCode = code;
    if (problemId) {
      const problem = await CodingProblem.findById(problemId).select('slug');
      if (problem?.slug) {
        executableCode = wrapProblemDriver(problem.slug, code, language);
      }
    }

    // If Judge0 is not configured, execute locally via Python / Node.js / Java
    if (!isJudge0Configured()) {
      const localRes = await executeCodeLocally({ code: executableCode, language, stdin });
      return res.json({
        success: true,
        data: {
          status: localRes.status,
          output: localRes.stdout || localRes.stderr || localRes.compileOutput || '',
          stdout: localRes.stdout,
          stderr: localRes.stderr,
          executionTime: localRes.executionTime,
          memoryUsed: localRes.memoryUsed,
          compileOutput: localRes.compileOutput,
          configured: true,
        },
      });
    }

    const langId = LANGUAGE_IDS[language];
    const result = await submitToJudge0(executableCode, langId, stdin);

    const stdout = result.stdout || '';
    const stderr = result.stderr || result.compile_output || '';
    const status = mapJudge0Status(result.status?.id);

    return res.json({
      success: true,
      data: {
        status,
        output: stdout || stderr,
        stdout,
        stderr,
        executionTime: result.time ? parseFloat(result.time) * 1000 : null,
        memoryUsed: result.memory || null,
        compileOutput: result.compile_output || null,
      },
    });
  } catch (error) {
    if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
      return next(new AppError('Code execution service is unreachable.', 503));
    }
    next(error);
  }
};

// POST /api/v1/code/submit
export const submitCode = async (req, res, next) => {
  try {
    const parsed = submitSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.errors[0].message, 400));
    }

    const { code, language, problemId } = parsed.data;

    const problem = await CodingProblem.findById(problemId);
    if (!problem || !problem.isPublished) {
      return next(new AppError('Problem not found.', 404));
    }

    if (!problem.supportedLanguages.includes(language)) {
      return next(new AppError(`Language '${language}' is not supported for this problem.`, 400));
    }

    const testCases = problem.testCases || [];
    if (testCases.length === 0) {
      return next(new AppError('This problem has no test cases configured yet.', 400));
    }

    // Create a pending submission record
    const submission = await Submission.create({
      student: req.user._id,
      problem: problemId,
      language,
      code,
      status: 'RUNNING',
      totalCount: testCases.length,
    });

    problem.attemptCount += 1;
    await problem.save();

    let testResults = [];
    let passedCount = 0;
    let hasCompileError = false;

    const alreadyAccepted = await Submission.exists({
      student: req.user._id,
      problem: problemId,
      status: 'ACCEPTED',
      isRun: false,
    });

    if (!isJudge0Configured()) {
      for (let i = 0; i < testCases.length; i++) {
        const tc = testCases[i];
        const runRes = await runProblemTestCase({
          code,
          language,
          problemSlug: problem.slug,
          stdin: tc.input,
          expectedOutput: tc.expectedOutput,
        });

        if (runRes.passed) passedCount++;
        if (runRes.isCompileError) hasCompileError = true;

        testResults.push({
          testCaseIndex: i,
          input: tc.isHidden ? '[hidden test]' : tc.input,
          expectedOutput: tc.isHidden ? '[hidden output]' : tc.expectedOutput,
          actualOutput: tc.isHidden && !runRes.passed ? '[hidden output]' : runRes.actualOutput,
          passed: runRes.passed,
          executionTime: runRes.executionTime,
          memoryUsed: runRes.memoryUsed,
          errorMessage: runRes.errorMessage,
        });
      }
    } else {
      // Run against Judge0 API
      const langId = LANGUAGE_IDS[language];
      for (let i = 0; i < testCases.length; i++) {
        const tc = testCases[i];
        try {
          const result = await submitToJudge0(code, langId, tc.input);
          const actualOutput = (result.stdout || '').trim();
          const expected = tc.expectedOutput.trim();
          const passed = actualOutput === expected;
          if (passed) passedCount++;

          testResults.push({
            testCaseIndex: i,
            input: tc.isHidden ? '[hidden]' : tc.input,
            expectedOutput: tc.isHidden ? '[hidden]' : expected,
            actualOutput: tc.isHidden && !passed ? '[hidden]' : actualOutput,
            passed,
            executionTime: result.time ? parseFloat(result.time) * 1000 : null,
            memoryUsed: result.memory || null,
            errorMessage: result.stderr || result.compile_output || null,
          });
        } catch {
          testResults.push({
            testCaseIndex: i,
            input: tc.isHidden ? '[hidden]' : tc.input,
            expectedOutput: tc.isHidden ? '[hidden]' : tc.expectedOutput,
            actualOutput: 'Execution error',
            passed: false,
            errorMessage: 'Execution service error',
          });
        }
      }
    }

    const allPassed = passedCount === testCases.length;
    const finalStatus = allPassed
      ? 'ACCEPTED'
      : hasCompileError || testResults.some((r) => r.errorMessage?.toLowerCase().includes('syntax') || r.errorMessage?.toLowerCase().includes('.java:'))
      ? 'COMPILATION_ERROR'
      : 'WRONG_ANSWER';

    const xpToAward = allPassed && !alreadyAccepted ? problem.xpReward : 0;

    submission.status = finalStatus;
    submission.testResults = testResults;
    submission.passedCount = passedCount;
    submission.xpAwarded = xpToAward;
    await submission.save();

    if (allPassed) {
      problem.successCount += 1;
      await problem.save();

      if (!alreadyAccepted) {
        const user = await User.findById(req.user._id);
        if (user) {
          user.xp += xpToAward;
          user.updateStreak();
          user.incrementSkills({
            problemSolving: 2,
            programmingFundamentals: 2,
            dataStructures: 2,
            algorithms: 2,
          });
          await user.save();
        }

        await LearningActivity.create({
          student: req.user._id,
          type: 'PROBLEM_SOLVED',
          referenceId: problem._id,
          referenceModel: 'CodingProblem',
          xpEarned: xpToAward,
          metadata: { language, submissionId: submission._id },
        });

        await checkAndAwardAchievements(req.user._id, 'PROBLEM_SOLVED');
      }
    } else {
      await LearningActivity.create({
        student: req.user._id,
        type: 'PROBLEM_ATTEMPTED',
        referenceId: problem._id,
        referenceModel: 'CodingProblem',
        xpEarned: 0,
        metadata: { language, submissionId: submission._id },
      });
    }

    return res.status(200).json({
      success: true,
      data: submission,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/code/submissions/:problemId
export const getProblemSubmissions = async (req, res, next) => {
  try {
    const submissions = await Submission.find({
      student: req.user._id,
      problem: req.params.problemId,
    })
      .sort({ createdAt: -1 })
      .limit(10);

    return res.json({ success: true, data: submissions });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/code/submissions
export const getMySubmissions = async (req, res, next) => {
  try {
    const submissions = await Submission.find({ student: req.user._id })
      .populate('problem', 'title difficulty category')
      .sort({ createdAt: -1 })
      .limit(20);

    return res.json({ success: true, data: submissions });
  } catch (error) {
    next(error);
  }
};

export const getSubmissions = getMySubmissions;

// GET /api/v1/code/submissions/:id
export const getSubmission = async (req, res, next) => {
  try {
    const submission = await Submission.findById(req.params.id)
      .populate('problem', 'title difficulty category starterCode');
    if (!submission) return next(new AppError('Submission not found.', 404));

    if (submission.student.toString() !== req.user._id.toString() && req.user.role !== 'ADMIN') {
      return next(new AppError('Access denied.', 403));
    }

    return res.json({ success: true, data: submission });
  } catch (error) {
    next(error);
  }
};

