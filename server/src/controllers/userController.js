import { z } from 'zod';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';

const updateProfileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  bio: z.string().max(500).optional(),
  institution: z.string().max(200).optional(),
  avatar: z.string().url('Invalid avatar URL').optional().or(z.literal('')),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must contain an uppercase letter')
    .regex(/[0-9]/, 'Must contain a number'),
});

// GET /api/v1/users/profile
export const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    return res.json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/users/profile
export const updateProfile = async (req, res, next) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.errors[0].message, 400));
    }

    const user = await User.findByIdAndUpdate(req.user._id, parsed.data, {
      new: true,
      runValidators: true,
    });

    return res.json({ success: true, data: { user }, message: 'Profile updated successfully.' });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/users/password
export const changePassword = async (req, res, next) => {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(parsed.error.errors[0].message, 400));
    }

    const user = await User.findById(req.user._id).select('+password');
    const isValid = await user.comparePassword(parsed.data.currentPassword);
    if (!isValid) {
      return next(new AppError('Current password is incorrect.', 400));
    }

    user.password = parsed.data.newPassword;
    await user.save();

    return res.json({ success: true, message: 'Password changed successfully.' });
  } catch (error) {
    next(error);
  }
};
