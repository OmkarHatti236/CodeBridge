import mongoose from 'mongoose';

const projectSubmissionSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'IndustryProject',
      required: true,
    },
    taskId: { type: mongoose.Schema.Types.ObjectId, required: true },
    notes: { type: String, maxlength: 5000, default: '' },
    codeSnippet: { type: String, maxlength: 10000, default: '' },
    repositoryUrl: { type: String, default: '' },
    status: {
      type: String,
      enum: ['NOT_STARTED', 'IN_PROGRESS', 'SUBMITTED', 'UNDER_REVIEW', 'COMPLETED', 'REVISION_REQUESTED'],
      default: 'SUBMITTED',
    },
    reviewFeedback: { type: String, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    xpAwarded: { type: Number, default: 0 },
  },
  { timestamps: true }
);

projectSubmissionSchema.index({ student: 1, project: 1, taskId: 1 });
projectSubmissionSchema.index({ status: 1 });

export default mongoose.model('ProjectSubmission', projectSubmissionSchema);
