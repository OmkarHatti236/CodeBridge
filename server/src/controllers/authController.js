import { z } from 'zod';
import User from '../models/User.js';
import LearningActivity from '../models/LearningActivity.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  revokeRefreshToken,
  revokeAllUserTokens,
  setCookies,
  clearCookies,
} from '../utils/tokenUtils.js';
import { AppError } from '../utils/AppError.js';

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  institution: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

// POST /api/v1/auth/register
export const register = async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      const errors = parsed.error.errors.map((e) => e.message);
      return next(new AppError(errors[0], 400, errors));
    }

    const { name, email, password, institution } = parsed.data;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return next(new AppError('An account with this email already exists.', 409));
    }

    const user = await User.create({ name, email, password, institution: institution || '' });

    const accessToken = generateAccessToken(user._id, user.role);
    const refreshToken = await generateRefreshToken(user._id);

    // Log activity
    await LearningActivity.create({
      student: user._id,
      type: 'LOGIN',
      metadata: { action: 'REGISTER' },
    });

    setCookies(res, accessToken, refreshToken);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      data: {
        user,
        accessToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/auth/login
export const login = async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.errors[0].message, 400));
    }

    const { email, password } = parsed.data;

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return next(new AppError('Invalid email or password.', 401));
    }

    if (!user.isActive) {
      return next(new AppError('Your account has been deactivated. Contact support.', 403));
    }

    user.lastLogin = new Date();
    user.updateStreak();
    await user.save();

    const accessToken = generateAccessToken(user._id, user.role);
    const refreshToken = await generateRefreshToken(user._id);

    await LearningActivity.create({
      student: user._id,
      type: 'LOGIN',
    });

    setCookies(res, accessToken, refreshToken);

    const userObj = user.toJSON();

    return res.json({
      success: true,
      message: 'Logged in successfully.',
      data: { user: userObj, accessToken },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/auth/logout
export const logout = async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken;
    if (token) {
      await revokeRefreshToken(token);
    }
    clearCookies(res);
    return res.json({ success: true, message: 'Logged out successfully.' });
  } catch (error) {
    next(error);
  }
};

// POST /api/v1/auth/refresh
export const refresh = async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!token) {
      return next(new AppError('Refresh token not provided.', 401));
    }

    const record = await verifyRefreshToken(token);
    if (!record) {
      clearCookies(res);
      return next(new AppError('Invalid or expired refresh token. Please log in again.', 401));
    }

    const user = record.user;
    if (!user.isActive) {
      return next(new AppError('Account deactivated.', 403));
    }

    // Rotate refresh token
    await revokeRefreshToken(token);
    const newRefreshToken = await generateRefreshToken(user._id);
    const newAccessToken = generateAccessToken(user._id, user.role);

    setCookies(res, newAccessToken, newRefreshToken);

    return res.json({
      success: true,
      data: { accessToken: newAccessToken },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/auth/me
export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    return res.json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
};
