import express from 'express';
import { AuditLog } from '../models/AuditLog.js';
import { Course } from '../models/Course.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', requireAuth, requireRole('instructor'), async (req, res, next) => {
  try {
    const myCourses = await Course.find({ instructor: req.user._id }).select('_id title').lean();
    const myCourseIds = myCourses.map((c) => c._id);

    const filter = { course: { $in: myCourseIds } };
    if (req.query.courseId) {
      const allowed = myCourseIds.some((id) => id.toString() === req.query.courseId);
      if (!allowed) {
        return res.status(403).json({ error: 'Access denied for this course audit log.' });
      }
      filter.course = req.query.courseId;
    }
    if (req.query.severity && ['info', 'warning', 'critical'].includes(req.query.severity)) {
      filter.severity = req.query.severity;
    }

    const [logs, summaryAgg] = await Promise.all([
      AuditLog.find(filter)
        .populate('course', 'title')
        .populate('quiz', 'title')
        .sort({ createdAt: -1 })
        .limit(80)
        .lean(),
      AuditLog.aggregate([
        { $match: { course: { $in: myCourseIds } } },
        { $group: { _id: '$eventType', count: { $sum: 1 } } },
      ]),
    ]);

    const countsByEvent = {};
    for (const row of summaryAgg) {
      countsByEvent[row._id] = row.count;
    }

    res.json({
      logs,
      summary: {
        injectionsBlocked: countsByEvent.injection_blocked || 0,
        hiddenCharsStripped: countsByEvent.hidden_chars_stripped || 0,
        lowGroundingFlagged: countsByEvent.low_grounding || 0,
        filesRejected: countsByEvent.file_rejected || 0,
        lateSubmitsBlocked: countsByEvent.late_submit_blocked || 0,
        quizzesGenerated: countsByEvent.quiz_generated || 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
