import User from '../models/User.js';
import Submission from '../models/Submission.js';
import DebuggingAttempt from '../models/DebuggingAttempt.js';
import ProjectSubmission from '../models/ProjectSubmission.js';
import LearningActivity from '../models/LearningActivity.js';
import CodingProblem from '../models/CodingProblem.js';
import DebuggingExercise from '../models/DebuggingExercise.js';
import IndustryProject from '../models/IndustryProject.js';
import { AppError } from '../utils/AppError.js';
import { z } from 'zod';

// GET /api/v1/admin/users
export const getUsers = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, role, isActive } = req.query;
    const filter = {};
    if (role) filter.role = role.toUpperCase();
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      User.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: {
        users,
        pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit)) },
      },
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/admin/users/:id/status
export const updateUserStatus = async (req, res, next) => {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      return next(new AppError('isActive must be a boolean.', 400));
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { new: true }
    );
    if (!user) return next(new AppError('User not found.', 404));

    return res.json({
      success: true,
      message: `User account ${isActive ? 'activated' : 'deactivated'}.`,
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/admin/users/:id
export const getUserDetail = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return next(new AppError('User not found.', 404));

    const [submissions, debugAttempts, projectSubs] = await Promise.all([
      Submission.countDocuments({ student: user._id, isRun: false }),
      DebuggingAttempt.countDocuments({ student: user._id }),
      ProjectSubmission.countDocuments({ student: user._id }),
    ]);

    return res.json({
      success: true,
      data: {
        user,
        stats: { submissions, debugAttempts, projectSubs },
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/admin/analytics
export const getPlatformAnalytics = async (req, res, next) => {
  try {
    const [
      totalStudents,
      activeStudents,
      totalProblems,
      totalExercises,
      totalProjects,
      totalSubmissions,
      acceptedSubmissions,
      totalDebugAttempts,
      debugSolved,
    ] = await Promise.all([
      User.countDocuments({ role: 'STUDENT' }),
      User.countDocuments({ role: 'STUDENT', isActive: true }),
      CodingProblem.countDocuments({ isPublished: true }),
      DebuggingExercise.countDocuments({ isPublished: true }),
      IndustryProject.countDocuments({ isPublished: true }),
      Submission.countDocuments({ isRun: false }),
      Submission.countDocuments({ status: 'ACCEPTED', isRun: false }),
      DebuggingAttempt.countDocuments(),
      DebuggingAttempt.countDocuments({ status: 'PASSED' }),
    ]);

    // Signups per day for last 14 days
    const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    const signupTrend = await User.aggregate([
      { $match: { createdAt: { $gte: twoWeeksAgo }, role: 'STUDENT' } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // Submission trend
    const submissionTrend = await Submission.aggregate([
      { $match: { createdAt: { $gte: twoWeeksAgo }, isRun: false } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
          accepted: { $sum: { $cond: [{ $eq: ['$status', 'ACCEPTED'] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    return res.json({
      success: true,
      data: {
        overview: {
          totalStudents,
          activeStudents,
          totalProblems,
          totalExercises,
          totalProjects,
          totalSubmissions,
          acceptedSubmissions,
          successRate:
            totalSubmissions > 0
              ? Math.round((acceptedSubmissions / totalSubmissions) * 100)
              : 0,
          totalDebugAttempts,
          debugSuccessRate:
            totalDebugAttempts > 0
              ? Math.round((debugSolved / totalDebugAttempts) * 100)
              : 0,
        },
        signupTrend,
        submissionTrend,
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/admin/submissions — review project submissions
export const getProjectSubmissionsForReview = async (req, res, next) => {
  try {
    const { status = 'SUBMITTED', page = 1, limit = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const [submissions, total] = await Promise.all([
      ProjectSubmission.find({ status })
        .populate('student', 'name email')
        .populate('project', 'title category')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      ProjectSubmission.countDocuments({ status }),
    ]);

    return res.json({
      success: true,
      data: {
        submissions,
        pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit)) },
      },
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/admin/submissions/:id/review
export const reviewProjectSubmission = async (req, res, next) => {
  try {
    const { status, reviewFeedback } = req.body;
    if (!['COMPLETED', 'REVISION_REQUESTED', 'UNDER_REVIEW'].includes(status)) {
      return next(new AppError('Invalid status for review.', 400));
    }

    const submission = await ProjectSubmission.findByIdAndUpdate(
      req.params.id,
      {
        status,
        reviewFeedback: reviewFeedback || '',
        reviewedBy: req.user._id,
        reviewedAt: new Date(),
      },
      { new: true }
    ).populate('student', 'name email');

    if (!submission) return next(new AppError('Submission not found.', 404));

    if (status === 'COMPLETED') {
      const project = await IndustryProject.findById(submission.project);
      const task = project?.tasks.id(submission.taskId);
      const xp = task?.xpReward || 25;
      submission.xpAwarded = xp;
      await submission.save();

      await User.findByIdAndUpdate(submission.student._id, { $inc: { xp } });
      await LearningActivity.create({
        student: submission.student._id,
        type: 'PROJECT_COMPLETED',
        referenceId: submission.project,
        referenceModel: 'IndustryProject',
        xpEarned: xp,
      });
    }

    return res.json({ success: true, message: 'Submission reviewed.', data: { submission } });
  } catch (error) {
    next(error);
  }
};
