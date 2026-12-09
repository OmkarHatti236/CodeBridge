import { z } from 'zod';
import IndustryProject from '../models/IndustryProject.js';
import ProjectSubmission from '../models/ProjectSubmission.js';
import User from '../models/User.js';
import LearningActivity from '../models/LearningActivity.js';
import { AppError } from '../utils/AppError.js';
import { checkAndAwardAchievements } from '../services/achievementService.js';
import { analyzeCodeReview } from '../services/localAiEngine.js';

const submitTaskSchema = z.object({
  notes: z.string().max(5000).optional().default(''),
  codeSnippet: z.string().max(10000).optional().default(''),
  repositoryUrl: z.string().url('Invalid repository URL').optional().or(z.literal('')),
});

// GET /api/v1/projects
export const getProjects = async (req, res, next) => {
  try {
    const { page = 1, limit = 12, category, difficulty, search } = req.query;
    const filter = {};
    if (req.user?.role !== 'ADMIN') filter.isPublished = true;
    if (category) filter.category = category;
    if (difficulty) filter.difficulty = difficulty.toUpperCase();
    if (search) filter.title = { $regex: search, $options: 'i' };

    const skip = (Number(page) - 1) * Number(limit);
    const [projects, total] = await Promise.all([
      IndustryProject.find(filter)
        .select('-tasks.acceptanceCriteria')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      IndustryProject.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: {
        projects,
        pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit)) },
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/projects/:id
export const getProject = async (req, res, next) => {
  try {
    const project = await IndustryProject.findById(req.params.id);
    if (!project) return next(new AppError('Project not found.', 404));
    if (!project.isPublished && req.user?.role !== 'ADMIN') {
      return next(new AppError('Project not found.', 404));
    }

    // Attach submission status & feedback for this student
    let taskStatuses = {};
    let taskSubmissions = {};
    if (req.user) {
      const submissions = await ProjectSubmission.find({
        student: req.user._id,
        project: project._id,
      }).select('taskId status repositoryUrl notes reviewFeedback xpAwarded updatedAt');
      submissions.forEach((s) => {
        const tid = s.taskId.toString();
        taskStatuses[tid] = s.status;
        taskSubmissions[tid] = s;
      });
    }

    return res.json({
      success: true,
      data: { project, taskStatuses, taskSubmissions },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/projects/my-projects
export const getMyProjects = async (req, res, next) => {
  try {
    const submissions = await ProjectSubmission.find({ student: req.user._id })
      .populate('project', 'title category difficulty thumbnail')
      .sort({ updatedAt: -1 });

    // Group by project
    const projectMap = new Map();
    for (const sub of submissions) {
      const pid = sub.project._id.toString();
      if (!projectMap.has(pid)) {
        projectMap.set(pid, {
          project: sub.project,
          submissions: [],
        });
      }
      projectMap.get(pid).submissions.push(sub);
    }

    return res.json({
      success: true,
      data: { projects: Array.from(projectMap.values()) },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/projects/:id/tasks/:taskId/submit
export const submitTask = async (req, res, next) => {
  try {
    const parsed = submitTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.errors[0].message, 400));
    }

    const { id: projectId, taskId } = req.params;

    const project = await IndustryProject.findById(projectId);
    if (!project || !project.isPublished) {
      return next(new AppError('Project not found.', 404));
    }

    const task = project.tasks.id(taskId);
    if (!task) return next(new AppError('Task not found.', 404));

    // Upsert submission
    const existing = await ProjectSubmission.findOne({
      student: req.user._id,
      project: projectId,
      taskId,
    });

    if (existing && ['COMPLETED', 'UNDER_REVIEW'].includes(existing.status)) {
      return next(new AppError('This task is already completed or under review.', 400));
    }

    // Generate automated PR-style mentor feedback
    let reviewFeedback = `PR link (${parsed.data.repositoryUrl || 'submitted'}) logged for "${task.title}".`;
    if (parsed.data.codeSnippet && parsed.data.codeSnippet.trim().length > 10) {
      const audit = analyzeCodeReview({
        code: parsed.data.codeSnippet,
        language: 'javascript',
        problemTitle: task.title,
      });
      reviewFeedback = `Automated PR Audit (${audit.overallScore}/100): ${audit.summary} Next focus: ${audit.suggestions[0]}`;
    } else if (parsed.data.notes && parsed.data.notes.trim().length > 15) {
      reviewFeedback = `Architecture notes reviewed for "${task.title}". Verify all ${task.acceptanceCriteria?.length || 0} acceptance criteria with integration tests.`;
    }

    const firstSubmission = !existing;
    const xpToAward = firstSubmission ? (task.xpReward || 25) : 0;

    const submissionData = {
      student: req.user._id,
      project: projectId,
      taskId,
      notes: parsed.data.notes,
      codeSnippet: parsed.data.codeSnippet,
      repositoryUrl: parsed.data.repositoryUrl || '',
      status: 'SUBMITTED',
      reviewFeedback,
      xpAwarded: existing ? existing.xpAwarded : xpToAward,
    };

    let submission;
    if (existing) {
      Object.assign(existing, submissionData);
      submission = await existing.save();
    } else {
      submission = await ProjectSubmission.create(submissionData);
    }

    if (firstSubmission) {
      const user = await User.findById(req.user._id);
      if (user) {
        user.xp += xpToAward;
        user.updateStreak();
        user.incrementSkills({
          projectDevelopment: 4,
          apiDevelopment: 3,
          collaboration: 3,
        });
        await user.save();
      }
    }

    await LearningActivity.create({
      student: req.user._id,
      type: 'PROJECT_SUBMITTED',
      referenceId: project._id,
      referenceModel: 'IndustryProject',
      xpEarned: xpToAward,
      metadata: { taskId, taskTitle: task.title },
    });

    await checkAndAwardAchievements(req.user._id, 'PROJECT_SUBMITTED');

    return res.status(existing ? 200 : 201).json({
      success: true,
      message: firstSubmission
        ? `Task submitted! +${xpToAward} XP awarded.`
        : 'Task submission updated.',
      data: { submission },
    });
  } catch (error) {
    next(error);
  }
};
