import mongoose from 'mongoose';

const quizSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', default: null },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 140 },
    description: { type: String, trim: true, default: '', maxlength: 600 },
    durationMinutes: { type: Number, required: true, min: 1, max: 180, default: 10 },
    passingScore: { type: Number, min: 1, max: 100, default: 60 },
    isPublished: { type: Boolean, default: false, index: true },
    publishedAt: { type: Date, default: null },
    generationMode: {
      type: String,
      enum: ['gemini', 'local_preview', 'manual'],
      default: 'local_preview',
    },
    difficultyMix: {
      easy: { type: Number, default: 40 },
      medium: { type: Number, default: 40 },
      hard: { type: Number, default: 20 },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const Quiz = mongoose.model('Quiz', quizSchema);
