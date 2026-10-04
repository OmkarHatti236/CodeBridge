import mongoose from 'mongoose';

const submissionSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    problem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CodingProblem',
      required: true,
    },
    language: {
      type: String,
      enum: ['python', 'javascript', 'java', 'cpp'],
      required: true,
    },
    code: { type: String, required: true, maxlength: 50000 },
    status: {
      type: String,
      enum: [
        'PENDING',
        'RUNNING',
        'ACCEPTED',
        'WRONG_ANSWER',
        'RUNTIME_ERROR',
        'TIME_LIMIT_EXCEEDED',
        'COMPILATION_ERROR',
        'MEMORY_LIMIT_EXCEEDED',
        'FAILED',
      ],
      default: 'PENDING',
    },
    testResults: [
      {
        testCaseIndex: Number,
        input: String,
        expectedOutput: String,
        actualOutput: String,
        passed: Boolean,
        executionTime: Number,
        memoryUsed: Number,
        errorMessage: String,
      },
    ],
    passedCount: { type: Number, default: 0 },
    totalCount: { type: Number, default: 0 },
    executionTime: { type: Number }, // ms
    memoryUsed: { type: Number }, // KB
    judge0Token: { type: String }, // Judge0 submission token
    isRun: { type: Boolean, default: false }, // true if "Run" (not Submit)
    xpAwarded: { type: Number, default: 0 },
  },
  { timestamps: true }
);

submissionSchema.index({ student: 1, problem: 1 });
submissionSchema.index({ student: 1, createdAt: -1 });
submissionSchema.index({ problem: 1, status: 1 });

export default mongoose.model('Submission', submissionSchema);
