import mongoose from 'mongoose';

const breakdownItemSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
    prompt: { type: String, default: '' },
    topic: { type: String, default: 'General' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    options: [{ type: String }],
    selectedIndex: { type: Number, default: null },
    correctIndex: { type: Number, required: true },
    isCorrect: { type: Boolean, required: true },
    explanation: { type: String, default: '' },
    citation: {
      materialId: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', default: null },
      materialName: { type: String, default: '' },
      chunkId: { type: String, default: '' },
      pageOrSection: { type: String, default: '' },
      quote: { type: String, default: '' },
    },
  },
  { _id: false }
);

const attemptSchema = new mongoose.Schema(
  {
    quiz: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', required: true, index: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    seed: { type: String, required: true },
    questionOrder: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
    // Maps questionId -> array of canonical option indices in displayed order, e.g. [2, 0, 3, 1]
    optionOrders: { type: Map, of: [Number], default: {} },
    // Maps questionId -> canonical chosen option index (0-3)
    answers: { type: Map, of: Number, default: {} },
    startedAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true },
    submittedAt: { type: Date, default: null },
    status: { type: String, enum: ['in_progress', 'submitted', 'expired'], default: 'in_progress', index: true },
    score: { type: Number, default: 0 },
    totalMarks: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    passed: { type: Boolean, default: false },
    breakdown: [breakdownItemSchema],
  },
  { timestamps: true }
);

export const Attempt = mongoose.model('Attempt', attemptSchema);
