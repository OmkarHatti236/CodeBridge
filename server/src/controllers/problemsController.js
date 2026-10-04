import { z } from 'zod';
import CodingProblem from '../models/CodingProblem.js';
import { AppError } from '../utils/AppError.js';

const problemSchema = z.object({
  title: z.string().min(5).max(200),
  description: z.string().min(20),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']),
  category: z.enum([
    'Arrays', 'Strings', 'Hashing', 'Sorting', 'Searching',
    'Recursion', 'Linked Lists', 'Stacks', 'Queues', 'Trees',
    'Graphs', 'Dynamic Programming', 'SQL', 'Other',
  ]),
  tags: z.array(z.string()).optional(),
  constraints: z.string().optional(),
  inputFormat: z.string().optional(),
  outputFormat: z.string().optional(),
  examples: z.array(z.object({
    input: z.string(),
    output: z.string(),
    explanation: z.string().optional(),
  })).optional(),
  testCases: z.array(z.object({
    input: z.string(),
    expectedOutput: z.string(),
    isHidden: z.boolean().optional(),
    explanation: z.string().optional(),
  })).optional(),
  starterCode: z.object({
    python: z.string().optional(),
    javascript: z.string().optional(),
    java: z.string().optional(),
    cpp: z.string().optional(),
  }).optional(),
  supportedLanguages: z.array(z.string()).optional(),
  timeLimit: z.number().min(100).max(30000).optional(),
  memoryLimit: z.number().min(32).max(1024).optional(),
  isPublished: z.boolean().optional(),
  xpReward: z.number().min(5).max(100).optional(),
});

// GET /api/v1/problems
export const getProblems = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 20,
      difficulty,
      category,
      language,
      search,
      isPublished,
    } = req.query;

    const filter = {};

    // Students only see published problems
    if (req.user?.role !== 'ADMIN') {
      filter.isPublished = true;
    } else if (isPublished !== undefined) {
      filter.isPublished = isPublished === 'true';
    }

    if (difficulty) filter.difficulty = difficulty.toUpperCase();
    if (category) filter.category = category;
    if (language) filter.supportedLanguages = { $in: [language] };
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [problems, total] = await Promise.all([
      CodingProblem.find(filter)
        .select('-testCases -starterCode')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      CodingProblem.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: {
        problems,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit)),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/problems/:id
export const getProblem = async (req, res, next) => {
  try {
    const problem = await CodingProblem.findById(req.params.id);
    if (!problem) return next(new AppError('Problem not found.', 404));
    if (!problem.isPublished && req.user?.role !== 'ADMIN') {
      return next(new AppError('Problem not found.', 404));
    }

    // Never expose hidden test cases to students
    const problemData = problem.toObject();
    if (req.user?.role !== 'ADMIN') {
      problemData.testCases = problemData.testCases.filter((tc) => !tc.isHidden);
    }

    return res.json({ success: true, data: { problem: problemData } });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/problems — Admin only
export const createProblem = async (req, res, next) => {
  try {
    const parsed = problemSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.errors[0].message, 400));
    }

    const problem = await CodingProblem.create({
      ...parsed.data,
      createdBy: req.user._id,
    });

    return res.status(201).json({ success: true, data: { problem } });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/problems/:id — Admin only
export const updateProblem = async (req, res, next) => {
  try {
    const parsed = problemSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.errors[0].message, 400));
    }

    const problem = await CodingProblem.findByIdAndUpdate(
      req.params.id,
      parsed.data,
      { new: true, runValidators: true }
    );
    if (!problem) return next(new AppError('Problem not found.', 404));

    return res.json({ success: true, data: { problem } });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/v1/problems/:id — Admin only
export const deleteProblem = async (req, res, next) => {
  try {
    const problem = await CodingProblem.findByIdAndDelete(req.params.id);
    if (!problem) return next(new AppError('Problem not found.', 404));

    return res.json({ success: true, message: 'Problem deleted successfully.' });
  } catch (error) {
    next(error);
  }
};
