import mongoose from 'mongoose';

const hintSchema = new mongoose.Schema({
  level: { type: Number, required: true }, // 1, 2, 3
  content: { type: String, required: true },
});

const debuggingExerciseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Exercise title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    scenario: {
      type: String,
      required: [true, 'Scenario description is required'],
    },
    language: {
      type: String,
      enum: ['python', 'javascript', 'java', 'cpp'],
      required: true,
    },
    brokenCode: { type: String, required: true },
    fixedCode: { type: String, required: true, select: false },
    expectedBehavior: { type: String, required: true },
    difficulty: {
      type: String,
      enum: ['EASY', 'MEDIUM', 'HARD'],
      required: true,
    },
    category: { type: String, required: true },
    hints: [hintSchema],
    testCases: [
      {
        input: { type: String, default: '' },
        expectedOutput: { type: String, required: true },
      },
    ],
    bugDescription: { type: String, select: false }, // Only for admin
    tags: [{ type: String }],
    isPublished: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    xpReward: { type: Number, default: 15 },
    completionCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

debuggingExerciseSchema.index({ difficulty: 1, category: 1 });
debuggingExerciseSchema.index({ isPublished: 1 });

export default mongoose.model('DebuggingExercise', debuggingExerciseSchema);
