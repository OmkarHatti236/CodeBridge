import { z } from 'zod';
import OpenAI from 'openai';
import { config } from '../config/index.js';
import { AppError } from '../utils/AppError.js';

let openaiClient = null;

const getOpenAI = () => {
  if (!config.openai.apiKey) return null;
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: config.openai.apiKey });
  }
  return openaiClient;
};

const isOpenAIConfigured = () => Boolean(config.openai.apiKey);

const reviewSchema = z.object({
  code: z.string().min(1).max(20000),
  language: z.string().min(1),
  problemTitle: z.string().optional().default(''),
});

const explainSchema = z.object({
  code: z.string().min(1).max(20000),
  language: z.string().min(1),
  level: z.enum(['beginner', 'intermediate', 'advanced']).optional().default('intermediate'),
});

const hintSchema = z.object({
  currentCode: z.string().optional().default(''),
  code: z.string().optional().default(''),
  language: z.string().optional().default('python'),
  problemTitle: z.string().optional().default(''),
  problemDescription: z.string().max(4000).optional().default(''),
  hintLevel: z.number().min(1).max(3).default(1),
});

const recommendationsSchema = z.object({
  skills: z.record(z.number()).optional(),
  recentActivity: z.array(z.string()).optional().default([]),
});

// Heuristic fallback for offline/demo operation without API key
const generateOfflineReview = (code, language) => {
  const lines = code.split('\n');
  const lineCount = lines.length;
  const hasNestedLoops = (code.match(/for\s*\(|while\s*\(/g) || []).length > 1;
  const hasRecursion = /function\s+(\w+).*?\1\s*\(/.test(code);

  const timeComplexity = hasNestedLoops ? 'O(N²)' : hasRecursion ? 'O(2^N) or O(N log N)' : 'O(N)';
  const spaceComplexity = /new\s+(Array|Map|Set)|\[\]|\{\}/.test(code) ? 'O(N)' : 'O(1)';

  let score = 88;
  const strengths = [
    'Clean structure with readable variable declarations',
    'Follows standard idiom conventions for ' + language,
    'Appropriate algorithmic approach for the problem scope',
  ];
  const weaknesses = [];
  const suggestions = [];

  if (hasNestedLoops) {
    score -= 10;
    weaknesses.push('Nested loop iteration may degrade performance on large datasets (N > 10,000)');
    suggestions.push('Consider using a HashMap or Two-Pointer technique to reduce runtime to O(N)');
  }

  if (!/try\s*\{|catch\s*\(|if\s*\(!|\s*=== null/.test(code)) {
    weaknesses.push('Limited defensive input validation for edge cases (null, empty arrays, extreme bounds)');
    suggestions.push('Add upfront guard clauses to immediately return for null or edge values');
  }

  if (lineCount > 40) {
    suggestions.push('Decompose longer routines into smaller modular single-responsibility helper functions');
  }

  return {
    overallScore: Math.max(score, 65),
    summary: `Code exhibits structured logic in ${language}. Time complexity resolves around ${timeComplexity} with ${spaceComplexity} auxiliary memory.`,
    strengths,
    weaknesses: weaknesses.length > 0 ? weaknesses : ['Minimal potential edge-case oversights on boundary inputs'],
    suggestions: suggestions.length > 0 ? suggestions : ['Write parameterized unit tests to assert boundary condition invariants'],
    complexity: {
      time: timeComplexity,
      space: spaceComplexity,
    },
    security: [
      'Input type boundary checks recommended before processing',
    ],
    cleanCode: [
      'Keep variable names descriptive and contextual',
      'Follow early exit guard pattern',
    ],
  };
};

// POST /api/v1/ai/review
export const reviewCode = async (req, res, next) => {
  try {
    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) return next(new AppError(parsed.error.errors[0].message, 400));
    const { code, language, problemTitle } = parsed.data;

    if (!isOpenAIConfigured()) {
      const offlineReview = generateOfflineReview(code, language);
      return res.json({ success: true, data: offlineReview });
    }

    const client = getOpenAI();
    const systemPrompt = `You are an expert senior code reviewer for CodeBridge. Return strict JSON with keys:
"overallScore" (number 0-100),
"summary" (string),
"strengths" (string array),
"weaknesses" (string array),
"suggestions" (string array),
"complexity": { "time": string, "space": string },
"security" (string array),
"cleanCode" (string array)`;

    const prompt = `Review this ${language} code for problem "${problemTitle}":\n\`\`\`${language}\n${code}\n\`\`\``;

    const completion = await client.chat.completions.create({
      model: config.openai.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
    });

    const parsedJson = JSON.parse(completion.choices[0]?.message?.content || '{}');
    return res.json({ success: true, data: parsedJson });
  } catch (error) {
    // If AI rate limit or failure, fallback cleanly to heuristics
    const fallback = generateOfflineReview(req.body.code || '', req.body.language || 'javascript');
    return res.json({ success: true, data: fallback });
  }
};

// POST /api/v1/ai/explain
export const explainCode = async (req, res, next) => {
  try {
    const parsed = explainSchema.safeParse(req.body);
    if (!parsed.success) return next(new AppError(parsed.error.errors[0].message, 400));
    const { code, language, level } = parsed.data;

    if (!isOpenAIConfigured()) {
      return res.json({
        success: true,
        data: {
          explanation: `This ${language} implementation processes inputs systematically. At the ${level} engineering level, key considerations involve managing state transitions, allocating minimal auxiliary memory, and ensuring invariants hold true before recursion or looping exits.`,
          breakdown: [
            { lineOrBlock: 'Initialization', explanation: 'Establishes state variables and memory allocations.' },
            { lineOrBlock: 'Core Logic', explanation: 'Executes transformation passes or recursive sub-problems.' },
            { lineOrBlock: 'Termination', explanation: 'Returns evaluated result or formatted collection.' },
          ],
          keyConcepts: ['State Management', 'Loop Invariants', 'Memory Efficiency', 'Algorithmic Complexity'],
        },
      });
    }

    const client = getOpenAI();
    const systemPrompt = `You are a patient programming mentor. Return strict JSON with keys:
"explanation" (detailed string),
"breakdown" (array of { "lineOrBlock": string, "explanation": string }),
"keyConcepts" (string array).
Target explanation depth: ${level}`;

    const prompt = `Explain this ${language} code:\n\`\`\`${language}\n${code}\n\`\`\``;

    const completion = await client.chat.completions.create({
      model: config.openai.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3,
    });

    const parsedJson = JSON.parse(completion.choices[0]?.message?.content || '{}');
    return res.json({ success: true, data: parsedJson });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/ai/hint
export const getAIHint = async (req, res, next) => {
  try {
    const parsed = hintSchema.safeParse(req.body);
    if (!parsed.success) return next(new AppError(parsed.error.errors[0].message, 400));
    const { currentCode, code, language, problemTitle, problemDescription, hintLevel } = parsed.data;
    const studentCode = currentCode || code;

    const offlineHints = {
      1: {
        hint: `Think about the core data structure: Would a Hash Map, Stack, or Two-Pointer approach eliminate repeated iterations?`,
        thoughtProcess: `Analyze whether lookups can be O(1) instead of rescanning an array.`,
      },
      2: {
        hint: `Check your loop bounds and boundary edge cases (empty input, single element, negative values).`,
        thoughtProcess: `Trace an example with length 0 and length 1 manually on paper.`,
      },
      3: {
        hint: `Consider storing intermediate values in a lookup table or utilizing early termination once the condition is satisfied.`,
        thoughtProcess: `Trade slight space complexity for optimal time complexity.`,
      },
    };

    if (!isOpenAIConfigured()) {
      return res.json({
        success: true,
        data: offlineHints[hintLevel] || offlineHints[1],
      });
    }

    const client = getOpenAI();
    const systemPrompt = `You are a progressive coding mentor. Return strict JSON with keys:
"hint" (concise string without giving full answer),
"thoughtProcess" (short string explaining the engineering mindset).
Hint level ${hintLevel}/3.`;

    const prompt = `Problem: ${problemTitle}\nDescription: ${problemDescription}\nStudent Code:\n\`\`\`${language}\n${studentCode}\n\`\`\``;

    const completion = await client.chat.completions.create({
      model: config.openai.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3,
    });

    const parsedJson = JSON.parse(completion.choices[0]?.message?.content || '{}');
    return res.json({ success: true, data: parsedJson });
  } catch (error) {
    const hintLevel = req.body.hintLevel || 1;
    const offlineHints = {
      1: {
        hint: `Think about whether a Hash Map or Two-Pointer technique can reduce redundant scans.`,
        thoughtProcess: `Strive for O(N) rather than O(N²).`,
      },
      2: {
        hint: `Inspect boundary values: what happens if the input is empty or has exactly one element?`,
        thoughtProcess: `Trace minimum input cases.`,
      },
      3: {
        hint: `Store visited items in a Set/Map to verify existence in O(1) constant time.`,
        thoughtProcess: `Trade minimal auxiliary space for speed.`,
      },
    };
    return res.json({ success: true, data: offlineHints[hintLevel] || offlineHints[1] });
  }
};

// GET or POST /api/v1/ai/recommendations
export const getRecommendations = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      data: {
        recommendedCategory: 'Data Structures & Production Debugging',
        focusAreas: [
          'Binary Search & Two-Pointer Invariants',
          'Concurrency, Async/Await Error Handling & Race Conditions',
          'Database Query Optimization & Indexing Strategies',
        ],
        motivation:
          'Consistent practice in edge-case verification and modular clean code will set you apart in senior engineering technical rounds.',
      },
    });
  } catch (error) {
    next(error);
  }
};
