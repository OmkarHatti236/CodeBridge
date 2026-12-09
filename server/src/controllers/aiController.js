import { z } from 'zod';
import OpenAI from 'openai';
import axios from 'axios';
import { config } from '../config/index.js';
import { AppError } from '../utils/AppError.js';
import {
  analyzeCodeReview,
  explainConceptOrCode,
  generateSmartHint,
  generatePersonalizedRecommendations,
} from '../services/localAiEngine.js';

let openaiClient = null;

const getOpenAI = () => {
  if (!config.openai.apiKey) return null;
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: config.openai.apiKey });
  }
  return openaiClient;
};

const isOpenAIConfigured = () => Boolean(config.openai.apiKey);
const isGeminiConfigured = () => Boolean(process.env.GEMINI_API_KEY);

async function callGeminiJson(systemPrompt, userPrompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const resp = await axios.post(
    url,
    {
      contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.25 },
    },
    { timeout: 15000 }
  );
  const text = resp.data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  return JSON.parse(cleaned || '{}');
}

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

// POST /api/v1/ai/review
export const reviewCode = async (req, res, next) => {
  try {
    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) return next(new AppError(parsed.error.errors[0].message, 400));
    const { code, language, problemTitle } = parsed.data;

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

    if (isOpenAIConfigured()) {
      const client = getOpenAI();
      const completion = await client.chat.completions.create({
        model: config.openai.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.2,
      });
      return res.json({ success: true, data: JSON.parse(completion.choices[0]?.message?.content || '{}') });
    }

    if (isGeminiConfigured()) {
      const data = await callGeminiJson(systemPrompt, prompt);
      return res.json({ success: true, data });
    }

    return res.json({ success: true, data: analyzeCodeReview({ code, language, problemTitle }) });
  } catch (error) {
    console.warn('AI review fallback triggered:', error?.message || error);
    const fallback = analyzeCodeReview({
      code: req.body.code || '',
      language: req.body.language || 'javascript',
      problemTitle: req.body.problemTitle || '',
    });
    return res.json({ success: true, data: fallback });
  }
};

// POST /api/v1/ai/explain
export const explainCode = async (req, res, next) => {
  try {
    const parsed = explainSchema.safeParse(req.body);
    if (!parsed.success) return next(new AppError(parsed.error.errors[0].message, 400));
    const { code, language, level } = parsed.data;

    const depthGuidance =
      level === 'beginner'
        ? 'Use clear, jargon-free language, a helpful real-world analogy, and a short runnable starter example.'
        : level === 'advanced'
        ? 'Focus on under-the-hood internals, memory/concurrency trade-offs, edge cases, and production patterns.'
        : 'Focus on execution mechanics, time/space complexity, idiomatic usage, and common bugs.';

    const systemPrompt = `You are a senior engineering mentor. Return strict JSON with keys:
"level": "${level}",
"summary" (concise 1-sentence takeaway string),
"explanation" (well-structured Markdown prose with numbered/bullet points; never put literal \\n escapes inside inline backticks),
"codeExample": { "language": string, "title": string, "code": string } (clean multi-line code snippet illustrating the concept at ${level} depth),
"breakdown" (array of { "lineOrBlock": string (clean readable heading without wrapping backticks), "explanation": string }),
"commonPitfalls" (array of concise watchout strings),
"keyConcepts" (string array).
Target explanation depth: ${level}. ${depthGuidance}`;
    const prompt = `Explain this ${language} code or engineering concept at ${level} depth:\n${code}`;

    if (isOpenAIConfigured()) {
      const client = getOpenAI();
      const completion = await client.chat.completions.create({
        model: config.openai.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.3,
      });
      const data = JSON.parse(completion.choices[0]?.message?.content || '{}');
      return res.json({ success: true, data: { level, ...data } });
    }

    if (isGeminiConfigured()) {
      const data = await callGeminiJson(systemPrompt, prompt);
      return res.json({ success: true, data: { level, ...data } });
    }

    return res.json({ success: true, data: explainConceptOrCode({ code, language, level }) });
  } catch (error) {
    console.warn('AI explain fallback triggered:', error?.message || error);
    return res.json({
      success: true,
      data: explainConceptOrCode({
        code: req.body.code || '',
        language: req.body.language || 'python',
        level: req.body.level || 'intermediate',
      }),
    });
  }
};

// POST /api/v1/ai/hint
export const getAIHint = async (req, res, next) => {
  try {
    const parsed = hintSchema.safeParse(req.body);
    if (!parsed.success) return next(new AppError(parsed.error.errors[0].message, 400));
    const { currentCode, code, language, problemTitle, problemDescription, hintLevel } = parsed.data;
    const studentCode = currentCode || code;

    const systemPrompt = `You are a progressive coding mentor. Return strict JSON with keys:
"hint" (concise string without giving full answer),
"thoughtProcess" (short string explaining the engineering mindset).
Hint level ${hintLevel}/3.`;
    const prompt = `Problem: ${problemTitle}\nDescription: ${problemDescription}\nStudent Code:\n\`\`\`${language}\n${studentCode}\n\`\`\``;

    if (isOpenAIConfigured()) {
      const client = getOpenAI();
      const completion = await client.chat.completions.create({
        model: config.openai.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.3,
      });
      return res.json({ success: true, data: JSON.parse(completion.choices[0]?.message?.content || '{}') });
    }

    if (isGeminiConfigured()) {
      const data = await callGeminiJson(systemPrompt, prompt);
      return res.json({ success: true, data });
    }

    return res.json({
      success: true,
      data: generateSmartHint({ currentCode: studentCode, language, problemTitle, problemDescription, hintLevel }),
    });
  } catch (error) {
    console.warn('AI hint fallback triggered:', error?.message || error);
    return res.json({
      success: true,
      data: generateSmartHint({
        currentCode: req.body.currentCode || req.body.code || '',
        language: req.body.language || 'python',
        problemTitle: req.body.problemTitle || '',
        problemDescription: req.body.problemDescription || '',
        hintLevel: req.body.hintLevel || 1,
      }),
    });
  }
};

// GET or POST /api/v1/ai/recommendations
export const getRecommendations = async (req, res, next) => {
  try {
    const recs = await generatePersonalizedRecommendations({ userId: req.user._id });
    return res.json({ success: true, data: recs });
  } catch (error) {
    next(error);
  }
};
