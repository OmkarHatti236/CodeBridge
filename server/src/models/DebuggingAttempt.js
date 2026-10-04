import mongoose from 'mongoose';

const debuggingAttemptSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    exercise: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DebuggingExercise',
      required: true,
    },
    submittedCode: { type: String, required: true },
    status: {
      type: String,
      enum: ['SUBMITTED', 'PASSED', 'FAILED'],
      default: 'SUBMITTED',
    },
    hintsUsed: { type: Number, default: 0 },
    testResults: [
      {
        input: String,
        expectedOutput: String,
        actualOutput: String,
        passed: Boolean,
      },
    ],
    passedCount: { type: Number, default: 0 },
    totalCount: { type: Number, default: 0 },
    xpAwarded: { type: Number, default: 0 },
  },
  { timestamps: true }
);

debuggingAttemptSchema.index({ student: 1, exercise: 1 });
debuggingAttemptSchema.index({ student: 1, createdAt: -1 });

export default mongoose.model('DebuggingAttempt', debuggingAttemptSchema);
