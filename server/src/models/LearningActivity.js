import mongoose from 'mongoose';

const learningActivitySchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: [
        'PROBLEM_SOLVED',
        'PROBLEM_ATTEMPTED',
        'DEBUG_SOLVED',
        'DEBUG_ATTEMPTED',
        'PROJECT_SUBMITTED',
        'PROJECT_COMPLETED',
        'CODE_REVIEWED',
        'AI_MENTOR_USED',
        'ACHIEVEMENT_EARNED',
        'LOGIN',
      ],
      required: true,
    },
    referenceId: { type: mongoose.Schema.Types.ObjectId }, // Reference to problem/exercise/etc.
    referenceModel: {
      type: String,
      enum: ['CodingProblem', 'DebuggingExercise', 'IndustryProject', 'Achievement'],
    },
    xpEarned: { type: Number, default: 0 },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    date: {
      type: Date,
      default: () => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        return d;
      },
    },
  },
  { timestamps: true }
);

learningActivitySchema.index({ student: 1, date: -1 });
learningActivitySchema.index({ student: 1, type: 1 });

export default mongoose.model('LearningActivity', learningActivitySchema);
