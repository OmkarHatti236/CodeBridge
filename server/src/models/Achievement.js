import mongoose from 'mongoose';

const achievementSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    title: { type: String, required: true },
    description: { type: String, required: true },
    icon: { type: String, default: '🏆' },
    category: {
      type: String,
      enum: ['CODING', 'DEBUGGING', 'PROJECTS', 'STREAK', 'GENERAL'],
      default: 'GENERAL',
    },
    xpReward: { type: Number, default: 50 },
    criteria: {
      type: { type: String }, // e.g., 'PROBLEMS_SOLVED', 'STREAK_DAYS', etc.
      threshold: { type: Number },
    },
    rarity: {
      type: String,
      enum: ['COMMON', 'RARE', 'EPIC', 'LEGENDARY'],
      default: 'COMMON',
    },
  },
  { timestamps: true }
);

// Student Achievement (junction)
const studentAchievementSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    achievement: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Achievement',
      required: true,
    },
    awardedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

studentAchievementSchema.index(
  { student: 1, achievement: 1 },
  { unique: true }
);

export const Achievement = mongoose.model('Achievement', achievementSchema);
export const StudentAchievement = mongoose.model(
  'StudentAchievement',
  studentAchievementSchema
);
