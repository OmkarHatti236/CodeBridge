import mongoose from 'mongoose';

const codeReviewSchema = new mongoose.Schema(
  {
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reviewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    code: { type: String, required: true, maxlength: 20000 },
    language: { type: String, required: true },
    context: { type: String, default: '' }, // What the code is supposed to do
    status: {
      type: String,
      enum: ['OPEN', 'IN_REVIEW', 'COMPLETED', 'CLOSED'],
      default: 'OPEN',
    },
    comments: [
      {
        author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        content: { type: String, required: true },
        lineNumber: { type: Number },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    summary: { type: String, default: '' }, // Final review summary
    rating: { type: Number, min: 1, max: 5 },
  },
  { timestamps: true }
);

codeReviewSchema.index({ requester: 1, createdAt: -1 });
codeReviewSchema.index({ reviewer: 1, status: 1 });
codeReviewSchema.index({ status: 1 });

export default mongoose.model('CodeReview', codeReviewSchema);
