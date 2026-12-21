import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 140 },
    description: { type: String, required: true, trim: true, maxlength: 1200 },
    category: { type: String, trim: true, default: 'Computer Science', maxlength: 60 },
    instructor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    isPublished: { type: Boolean, default: false, index: true },
    publishedAt: { type: Date, default: null },
    coverImageKey: { type: String, default: null },
    coverImageData: { type: Buffer, default: null, select: false },
    coverMimeType: { type: String, default: null },
    coverUpdatedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Course = mongoose.model('Course', courseSchema);
