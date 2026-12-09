import Submission from '../models/Submission.js';
import DebuggingAttempt from '../models/DebuggingAttempt.js';
import ProjectSubmission from '../models/ProjectSubmission.js';
import LearningActivity from '../models/LearningActivity.js';
import { StudentAchievement } from '../models/Achievement.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';

// GET /api/v1/analytics/dashboard
export const getDashboard = async (req, res, next) => {
  try {
    const studentId = req.user._id;
    const user = await User.findById(studentId);

    const [
      totalSubmissions,
      acceptedSubmissions,
      debugAttempts,
      debugSolved,
      projectSubs,
      achievements,
    ] = await Promise.all([
      Submission.countDocuments({ student: studentId, isRun: false }),
      Submission.countDocuments({ student: studentId, status: 'ACCEPTED', isRun: false }),
      DebuggingAttempt.countDocuments({ student: studentId }),
      DebuggingAttempt.countDocuments({ student: studentId, status: 'PASSED' }),
      ProjectSubmission.countDocuments({ student: studentId }),
      StudentAchievement.find({ student: studentId }).populate('achievement'),
    ]);

    const successRate =
      totalSubmissions > 0 ? Math.round((acceptedSubmissions / totalSubmissions) * 100) : 0;

    // Recent activity (last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const recentActivity = await LearningActivity.find({
      student: studentId,
      createdAt: { $gte: sevenDaysAgo },
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('referenceId');

    // Weekly chart data (last 7 days)
    const weeklyData = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      const [problems, debugs] = await Promise.all([
        Submission.countDocuments({
          student: studentId,
          createdAt: { $gte: date, $lt: nextDate },
          isRun: false,
        }),
        DebuggingAttempt.countDocuments({
          student: studentId,
          createdAt: { $gte: date, $lt: nextDate },
        }),
      ]);

      weeklyData.push({
        date: date.toISOString().slice(0, 10),
        day: date.toLocaleDateString('en-US', { weekday: 'short' }),
        problems,
        debugs,
        total: problems + debugs,
      });
    }

    // Recent submissions
    const recentSubmissions = await Submission.find({
      student: studentId,
      isRun: false,
    })
      .populate('problem', 'title difficulty category')
      .sort({ createdAt: -1 })
      .limit(5)
      .select('-code -testResults');

    const skillsObj = user.skills ? (user.skills.toObject ? user.skills.toObject() : user.skills) : {};
    const skillsArray = Object.entries(skillsObj).map(([key, value]) => ({
      key,
      label: key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase()),
      value,
    }));

    return res.json({
      success: true,
      data: {
        stats: {
          totalSubmissions,
          acceptedSubmissions,
          successRate,
          streak: user.streak,
          xp: user.xp,
          debugAttempts,
          debugSolved,
          projectsSubmitted: projectSubs,
          achievementsCount: achievements.length,
        },
        skills: skillsArray,
        weeklyActivity: weeklyData,
        weeklyData,
        recentSubmissions,
        recentAchievements: achievements.slice(0, 5),
        recentActivity: recentActivity.slice(0, 5),
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/analytics/skills
export const getSkills = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    // Calculate readiness score (average of all skills)
    const skillValues = Object.values(user.skills);
    const readinessScore =
      skillValues.length > 0
        ? Math.round(skillValues.reduce((a, b) => a + b, 0) / skillValues.length)
        : 0;

    const skillsArray = Object.entries(user.skills).map(([key, value]) => ({
      key,
      label: key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase()),
      value,
    }));

    return res.json({
      success: true,
      data: {
        skills: skillsArray,
        readinessScore,
        methodology:
          'Readiness score is the average of your 10 skill areas, each scored 0–100 based on your activity and performance on CodeBridge.',
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/analytics/activity
export const getActivity = async (req, res, next) => {
  try {
    const { days = 30 } = req.query;
    const from = new Date(Date.now() - Number(days) * 24 * 60 * 60 * 1000);

    const activities = await LearningActivity.find({
      student: req.user._id,
      createdAt: { $gte: from },
    }).sort({ createdAt: -1 });

    // Group by date
    const byDate = {};
    for (const act of activities) {
      const day = act.createdAt.toISOString().slice(0, 10);
      if (!byDate[day]) byDate[day] = { date: day, count: 0, xpEarned: 0, types: {} };
      byDate[day].count += 1;
      byDate[day].xpEarned += act.xpEarned || 0;
      byDate[day].types[act.type] = (byDate[day].types[act.type] || 0) + 1;
    }

    return res.json({
      success: true,
      data: {
        activities: Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date)),
        total: activities.length,
        totalXp: activities.reduce((sum, a) => sum + (a.xpEarned || 0), 0),
      },
    });
  } catch (error) {
    next(error);
  }
};
