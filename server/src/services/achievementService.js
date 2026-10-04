import { Achievement, StudentAchievement } from '../models/Achievement.js';
import Submission from '../models/Submission.js';
import DebuggingAttempt from '../models/DebuggingAttempt.js';
import ProjectSubmission from '../models/ProjectSubmission.js';
import User from '../models/User.js';

const ACHIEVEMENT_KEYS = {
  FIRST_SOLVE: 'FIRST_SOLVE',
  TEN_PROBLEMS: 'TEN_PROBLEMS',
  FIFTY_PROBLEMS: 'FIFTY_PROBLEMS',
  FIRST_DEBUG: 'FIRST_DEBUG',
  TEN_DEBUGS: 'TEN_DEBUGS',
  FIRST_PROJECT: 'FIRST_PROJECT',
  STREAK_7: 'STREAK_7',
  STREAK_30: 'STREAK_30',
  XP_500: 'XP_500',
  XP_2000: 'XP_2000',
};

/**
 * Award an achievement if not already earned and criteria met.
 */
const tryAward = async (studentId, key) => {
  const achievement = await Achievement.findOne({ key });
  if (!achievement) return null;

  const alreadyEarned = await StudentAchievement.findOne({
    student: studentId,
    achievement: achievement._id,
  });
  if (alreadyEarned) return null;

  const earned = await StudentAchievement.create({
    student: studentId,
    achievement: achievement._id,
  });

  // Award XP for the achievement itself
  await User.findByIdAndUpdate(studentId, { $inc: { xp: achievement.xpReward } });

  return { achievement, earned };
};

/**
 * Check and award achievements based on a trigger event.
 * @param {ObjectId} studentId
 * @param {string} trigger - 'PROBLEM_SOLVED' | 'DEBUG_SOLVED' | 'PROJECT_SUBMITTED'
 */
export const checkAndAwardAchievements = async (studentId, trigger) => {
  const earned = [];

  try {
    if (trigger === 'PROBLEM_SOLVED') {
      const solvedCount = await Submission.countDocuments({
        student: studentId,
        status: 'ACCEPTED',
        isRun: false,
      });

      if (solvedCount >= 1) earned.push(await tryAward(studentId, ACHIEVEMENT_KEYS.FIRST_SOLVE));
      if (solvedCount >= 10) earned.push(await tryAward(studentId, ACHIEVEMENT_KEYS.TEN_PROBLEMS));
      if (solvedCount >= 50) earned.push(await tryAward(studentId, ACHIEVEMENT_KEYS.FIFTY_PROBLEMS));
    }

    if (trigger === 'DEBUG_SOLVED') {
      const debugCount = await DebuggingAttempt.countDocuments({
        student: studentId,
        status: 'PASSED',
      });

      if (debugCount >= 1) earned.push(await tryAward(studentId, ACHIEVEMENT_KEYS.FIRST_DEBUG));
      if (debugCount >= 10) earned.push(await tryAward(studentId, ACHIEVEMENT_KEYS.TEN_DEBUGS));
    }

    if (trigger === 'PROJECT_SUBMITTED') {
      const projCount = await ProjectSubmission.countDocuments({ student: studentId });
      if (projCount >= 1) earned.push(await tryAward(studentId, ACHIEVEMENT_KEYS.FIRST_PROJECT));
    }

    // Streak-based (check on any activity)
    const user = await User.findById(studentId);
    if (user) {
      if (user.streak >= 7) earned.push(await tryAward(studentId, ACHIEVEMENT_KEYS.STREAK_7));
      if (user.streak >= 30) earned.push(await tryAward(studentId, ACHIEVEMENT_KEYS.STREAK_30));
      if (user.xp >= 500) earned.push(await tryAward(studentId, ACHIEVEMENT_KEYS.XP_500));
      if (user.xp >= 2000) earned.push(await tryAward(studentId, ACHIEVEMENT_KEYS.XP_2000));
    }
  } catch (err) {
    // Non-critical — log but don't fail the request
    console.error('Achievement check error:', err.message);
  }

  return earned.filter(Boolean);
};
