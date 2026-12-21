import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null, index: true },
    material: { type: mongoose.Schema.Types.ObjectId, ref: 'Material', default: null },
    quiz: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', default: null },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    eventType: {
      type: String,
      enum: [
        'injection_blocked',
        'hidden_chars_stripped',
        'low_grounding',
        'quality_flagged',
        'file_rejected',
        'late_submit_blocked',
        'unauthorized_access',
        'quiz_generated',
        'quiz_published',
      ],
      required: true,
      index: true,
    },
    severity: { type: String, enum: ['info', 'warning', 'critical'], default: 'info', index: true },
    title: { type: String, required: true, maxlength: 180 },
    detail: { type: String, default: '', maxlength: 800 },
    snippet: { type: String, default: '', maxlength: 320 },
  },
  { timestamps: true }
);

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
