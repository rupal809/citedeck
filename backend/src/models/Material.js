import mongoose from 'mongoose';

const chunkSchema = new mongoose.Schema(
  {
    chunkId: { type: String, required: true },
    pageOrSection: { type: String, default: 'Section 1' },
    heading: { type: String, default: 'General' },
    text: { type: String, required: true },
    topic: { type: String, default: 'General' },
    sanitized: { type: Boolean, default: false },
    flaggedPatterns: [{ type: String }],
  },
  { _id: false }
);

const topicSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    chunkIds: [{ type: String }],
    keywordScore: { type: Number, default: 1 },
  },
  { _id: false }
);

const materialSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    originalName: { type: String, required: true, trim: true, maxlength: 220 },
    storageKey: { type: String, required: true, unique: true },
    extension: { type: String, enum: ['pdf', 'docx', 'doc'], required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    sha256: { type: String, required: true },
    wordCount: { type: Number, default: 0 },
    chunks: [chunkSchema],
    topics: [topicSchema],
    securitySummary: {
      totalChunks: { type: Number, default: 0 },
      flaggedChunks: { type: Number, default: 0 },
      injectionCount: { type: Number, default: 0 },
      hiddenCharsRemoved: { type: Number, default: 0 },
      status: { type: String, enum: ['clean', 'sanitized'], default: 'clean' },
    },
  },
  { timestamps: true }
);

export const Material = mongoose.model('Material', materialSchema);
