import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  acceptanceCriteria: [{ type: String }],
  difficulty: {
    type: String,
    enum: ['EASY', 'MEDIUM', 'HARD'],
    default: 'MEDIUM',
  },
  estimatedHours: { type: Number, default: 4 },
  order: { type: Number, default: 0 },
  xpReward: { type: Number, default: 25 },
});

const industryProjectSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    overview: {
      type: String,
      required: [true, 'Project overview is required'],
    },
    category: {
      type: String,
      enum: [
        'E-Commerce',
        'Banking',
        'Healthcare',
        'Inventory',
        'LMS',
        'CRM',
        'Other',
      ],
      required: true,
    },
    businessRequirements: { type: String, required: true },
    technologyRequirements: [{ type: String }],
    tasks: [taskSchema],
    difficulty: {
      type: String,
      enum: ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'],
      required: true,
    },
    estimatedHours: { type: Number, default: 20 },
    isPublished: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    enrolledCount: { type: Number, default: 0 },
    tags: [{ type: String }],
    thumbnail: { type: String, default: '' },
  },
  { timestamps: true }
);

industryProjectSchema.index({ category: 1, difficulty: 1 });
industryProjectSchema.index({ isPublished: 1 });

export default mongoose.model('IndustryProject', industryProjectSchema);
