import mongoose from 'mongoose';

const qualityCheckSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    passed: { type: Boolean, required: true },
    detail: { type: String, default: '' },
  },
  { _id: false }
);

const questionSchema = new mongoose.Schema(
  {
    quiz: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', required: true, index: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', default: null },
    prompt: { type: String, required: true, trim: true, maxlength: 800 },
    options: {
      type: [String],
      required: true,
      validate: [(arr) => Array.isArray(arr) && arr.length === 4, 'Exactly 4 options are required'],
    },
    correctIndex: { type: Number, required: true, min: 0, max: 3 },
    explanation: { type: String, trim: true, default: '', maxlength: 1000 },
    topic: { type: String, trim: true, default: 'General', index: true },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium', index: true },
    citation: {
      materialName: { type: String, default: '' },
      chunkId: { type: String, default: '' },
      pageOrSection: { type: String, default: '' },
      quote: { type: String, default: '' },
      groundingScore: { type: Number, min: 0, max: 100, default: 0 },
    },
    quality: {
      score: { type: Number, min: 0, max: 100, default: 0 },
      status: { type: String, enum: ['pass', 'review', 'fail'], default: 'review' },
      checks: [qualityCheckSchema],
    },
    reviewStatus: {
      type: String,
      enum: ['pending', 'approved', 'flagged'],
      default: 'pending',
      index: true,
    },
    editedByInstructor: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Question = mongoose.model('Question', questionSchema);
