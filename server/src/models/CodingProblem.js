import mongoose from 'mongoose';

const testCaseSchema = new mongoose.Schema({
  input: { type: String, required: true },
  expectedOutput: { type: String, required: true },
  isHidden: { type: Boolean, default: false },
  explanation: { type: String, default: '' },
});

const codingProblemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Problem title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
    },
    description: {
      type: String,
      required: [true, 'Problem description is required'],
    },
    difficulty: {
      type: String,
      enum: ['EASY', 'MEDIUM', 'HARD'],
      required: true,
    },
    category: {
      type: String,
      enum: [
        'Arrays',
        'Strings',
        'Hashing',
        'Sorting',
        'Searching',
        'Recursion',
        'Linked Lists',
        'Stacks',
        'Queues',
        'Trees',
        'Graphs',
        'Dynamic Programming',
        'SQL',
        'Other',
      ],
      required: true,
    },
    tags: [{ type: String }],
    constraints: { type: String, default: '' },
    inputFormat: { type: String, default: '' },
    outputFormat: { type: String, default: '' },
    examples: [
      {
        input: String,
        output: String,
        explanation: String,
      },
    ],
    testCases: [testCaseSchema],
    starterCode: {
      python: { type: String, default: '# Write your solution here\n' },
      javascript: { type: String, default: '// Write your solution here\n' },
      java: {
        type: String,
        default: 'public class Solution {\n    // Write your solution here\n}\n',
      },
      cpp: { type: String, default: '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    // Write your solution here\n    return 0;\n}\n' },
    },
    supportedLanguages: {
      type: [String],
      default: ['python', 'javascript', 'java', 'cpp'],
    },
    timeLimit: { type: Number, default: 2000 }, // ms
    memoryLimit: { type: Number, default: 256 }, // MB
    successCount: { type: Number, default: 0 },
    attemptCount: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    xpReward: { type: Number, default: 10 },
  },
  { timestamps: true }
);

// Auto-generate slug from title
codingProblemSchema.pre('save', function (next) {
  if (this.isModified('title')) {
    this.slug = this.title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
  }
  next();
});

codingProblemSchema.index({ difficulty: 1, category: 1 });
codingProblemSchema.index({ isPublished: 1 });
codingProblemSchema.index({ slug: 1 });

export default mongoose.model('CodingProblem', codingProblemSchema);
