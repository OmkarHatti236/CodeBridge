import { z } from 'zod';
import DebuggingExercise from '../models/DebuggingExercise.js';
import DebuggingAttempt from '../models/DebuggingAttempt.js';
import User from '../models/User.js';
import LearningActivity from '../models/LearningActivity.js';
import { AppError } from '../utils/AppError.js';
import { checkAndAwardAchievements } from '../services/achievementService.js';
import { runDebuggingSuite } from '../utils/localRunner.js';

const attemptSchema = z.object({
  submittedCode: z.string().min(1, 'Code is required').max(50000),
  hintsUsed: z.number().min(0).max(10).optional(),
});

// GET /api/v1/debugging
export const getExercises = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, difficulty, category, language, search } = req.query;

    const filter = {};
    if (req.user?.role !== 'ADMIN') filter.isPublished = true;
    if (difficulty) filter.difficulty = difficulty.toUpperCase();
    if (category) filter.category = category;
    if (language) filter.language = language;
    if (search) filter.title = { $regex: search, $options: 'i' };

    const skip = (Number(page) - 1) * Number(limit);
    const [exercises, total] = await Promise.all([
      DebuggingExercise.find(filter)
        .select('-fixedCode -bugDescription -testCases')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      DebuggingExercise.countDocuments(filter),
    ]);

    // Attach student completion status
    let completedIds = new Set();
    if (req.user) {
      const attempts = await DebuggingAttempt.find({
        student: req.user._id,
        status: 'PASSED',
      }).select('exercise');
      completedIds = new Set(attempts.map((a) => a.exercise.toString()));
    }

    const enriched = exercises.map((ex) => ({
      ...ex.toObject(),
      completed: completedIds.has(ex._id.toString()),
    }));

    return res.json({
      success: true,
      data: {
        exercises: enriched,
        pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit)) },
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/debugging/:id
export const getExercise = async (req, res, next) => {
  try {
    const exercise = await DebuggingExercise.findById(req.params.id).select(
      '-fixedCode -bugDescription'
    );
    if (!exercise) return next(new AppError('Exercise not found.', 404));
    if (!exercise.isPublished && req.user?.role !== 'ADMIN') {
      return next(new AppError('Exercise not found.', 404));
    }

    // Check if student has already passed
    let alreadySolved = false;
    if (req.user) {
      const attempt = await DebuggingAttempt.findOne({
        student: req.user._id,
        exercise: exercise._id,
        status: 'PASSED',
      });
      alreadySolved = Boolean(attempt);
    }

    return res.json({
      success: true,
      data: { exercise: { ...exercise.toObject(), alreadySolved } },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/debugging/:id/test (Dry-run regression suite)
export const testFix = async (req, res, next) => {
  try {
    const parsed = attemptSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.errors[0].message, 400));
    }

    const exercise = await DebuggingExercise.findById(req.params.id).select('+fixedCode');
    if (!exercise || !exercise.isPublished) {
      return next(new AppError('Exercise not found.', 404));
    }

    const testResults = await runDebuggingSuite({
      code: parsed.data.submittedCode,
      language: exercise.language,
      exercise,
    });

    const passedCount = testResults.filter((r) => r.passed).length;
    const totalCount = testResults.length || 1;
    const passed = testResults.length > 0 && passedCount === testResults.length;

    return res.json({
      success: true,
      data: {
        status: passed ? 'PASSED' : 'FAILED',
        passed,
        passedCount,
        totalCount,
        testResults,
        message: passed
          ? `All ${totalCount} regression checks passed! Submit your resolution to claim XP.`
          : `${passedCount}/${totalCount} checks passed. Inspect the failing output below.`,
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/debugging/:id/attempt
export const submitAttempt = async (req, res, next) => {
  try {
    const parsed = attemptSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.errors[0].message, 400));
    }

    const exercise = await DebuggingExercise.findById(req.params.id).select('+fixedCode');
    if (!exercise || !exercise.isPublished) {
      return next(new AppError('Exercise not found.', 404));
    }

    const { submittedCode } = parsed.data;

    // Run real regression tests against submitted code
    const testResults = await runDebuggingSuite({
      code: submittedCode,
      language: exercise.language,
      exercise,
    });

    const passedCount = testResults.filter((r) => r.passed).length;
    const totalCount = testResults.length || 1;
    const allPassed = testResults.length > 0 && passedCount === testResults.length;

    // Count how many hints this student has used
    const hintDocs = await DebuggingAttempt.find({
      student: req.user._id,
      exercise: exercise._id,
    }).sort({ createdAt: -1 });

    const recordedHints = hintDocs.length > 0 ? hintDocs[0].hintsUsed : 0;
    const hintsUsed = Math.max(recordedHints, parsed.data.hintsUsed || 0);

    const alreadySolved = await DebuggingAttempt.exists({
      student: req.user._id,
      exercise: exercise._id,
      status: 'PASSED',
    });

    const status = allPassed ? 'PASSED' : 'FAILED';
    const xpAwarded =
      status === 'PASSED' && !alreadySolved
        ? Math.max(exercise.xpReward - hintsUsed * 3, 5)
        : 0;

    const attempt = await DebuggingAttempt.create({
      student: req.user._id,
      exercise: exercise._id,
      submittedCode,
      status,
      hintsUsed,
      testResults,
      passedCount,
      totalCount,
      xpAwarded,
    });

    if (status === 'PASSED') {
      exercise.completionCount += 1;
      await exercise.save();

      if (!alreadySolved) {
        const user = await User.findById(req.user._id);
        if (user) {
          user.xp += xpAwarded;
          user.updateStreak();
          user.incrementSkills({
            debugging: 3,
            codeQuality: 1,
          });
          await user.save();
        }

        await LearningActivity.create({
          student: req.user._id,
          type: 'DEBUG_SOLVED',
          referenceId: exercise._id,
          referenceModel: 'DebuggingExercise',
          xpEarned: xpAwarded,
        });

        await checkAndAwardAchievements(req.user._id, 'DEBUG_SOLVED');
      }
    } else {
      await LearningActivity.create({
        student: req.user._id,
        type: 'DEBUG_ATTEMPTED',
        referenceId: exercise._id,
        referenceModel: 'DebuggingExercise',
        xpEarned: 0,
      });
    }

    return res.json({
      success: true,
      data: {
        attemptId: attempt._id,
        status,
        passedCount,
        totalCount: attempt.totalCount,
        testResults,
        xpAwarded,
        alreadySolved: Boolean(alreadySolved),
        message:
          status === 'PASSED'
            ? alreadySolved
              ? 'All checks passed! (You already earned XP for this exercise.)'
              : `Great job! You fixed the bug and earned ${xpAwarded} XP.`
            : `${passedCount}/${totalCount} checks passed. The submitted code did not fully resolve the issue.`,
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/debugging/:id/hint
export const getHint = async (req, res, next) => {
  try {
    const { level = 1 } = req.body;
    const exercise = await DebuggingExercise.findById(req.params.id);
    if (!exercise || !exercise.isPublished) {
      return next(new AppError('Exercise not found.', 404));
    }

    const hint = exercise.hints.find((h) => h.level === Number(level));
    if (!hint) {
      return next(new AppError(`No hint available at level ${level}.`, 404));
    }

    // Track hint usage by updating most recent attempt
    await DebuggingAttempt.findOneAndUpdate(
      { student: req.user._id, exercise: exercise._id, status: 'SUBMITTED' },
      { $inc: { hintsUsed: 1 } },
      { sort: { createdAt: -1 } }
    );

    return res.json({
      success: true,
      data: {
        hint: hint.content,
        level: hint.level,
        totalHints: exercise.hints.length,
        nextLevel: hint.level < exercise.hints.length ? hint.level + 1 : null,
      },
    });
  } catch (error) {
    next(error);
  }
};
