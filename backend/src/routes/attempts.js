import express from 'express';
import { env } from '../config/env.js';
import { Quiz } from '../models/Quiz.js';
import { Question } from '../models/Question.js';
import { Enrollment } from '../models/Enrollment.js';
import { Attempt } from '../models/Attempt.js';
import { AuditLog } from '../models/AuditLog.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { buildAttemptOrder, gradeAttempt, sanitizeQuestionForStudent } from '../services/quizEngine.js';
import { buildPerformanceInsights } from '../services/analytics.js';

const router = express.Router();

router.post('/quiz/:quizId/start', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.quizId).populate('course', 'title isPublished').lean();
    if (!quiz || !quiz.isPublished || !quiz.course?.isPublished) {
      return res.status(404).json({ error: 'Published quiz not found.' });
    }

    const enrolled = await Enrollment.findOne({ course: quiz.course._id, student: req.user._id }).lean();
    if (!enrolled) {
      return res.status(403).json({ error: 'Please enroll in this course before attempting the quiz.' });
    }

    const approvedQuestions = await Question.find({ quiz: quiz._id, reviewStatus: 'approved' }).lean();
    if (approvedQuestions.length === 0) {
      return res.status(400).json({ error: 'This quiz currently has no approved questions.' });
    }
    const questionsById = new Map(approvedQuestions.map((q) => [q._id.toString(), q]));

    // Resume existing in-progress attempt if it has not expired
    let attempt = await Attempt.findOne({
      quiz: quiz._id,
      student: req.user._id,
      status: 'in_progress',
    });

    const now = new Date();
    if (attempt && now > new Date(attempt.expiresAt)) {
      // Auto-finalize expired attempt server-side
      const graded = gradeAttempt({
        questionOrder: attempt.questionOrder,
        optionOrdersMap: attempt.optionOrders,
        questionsById,
        submittedAnswers: {},
        expiresAt: attempt.expiresAt,
        passingScore: quiz.passingScore,
        now,
        graceSeconds: env.quizGraceSeconds,
      });
      attempt.status = 'expired';
      attempt.submittedAt = now;
      attempt.score = graded.score;
      attempt.totalMarks = graded.totalMarks;
      attempt.percentage = graded.percentage;
      attempt.passed = graded.passed;
      attempt.breakdown = graded.breakdown;
      await attempt.save();
      attempt = null;
    }

    if (!attempt) {
      const { seed, questionOrder, optionOrders } = buildAttemptOrder(
        approvedQuestions.map((q) => q._id)
      );
      const startedAt = new Date();
      const expiresAt = new Date(startedAt.getTime() + quiz.durationMinutes * 60 * 1000);

      attempt = await Attempt.create({
        quiz: quiz._id,
        course: quiz.course._id,
        student: req.user._id,
        seed,
        questionOrder,
        optionOrders,
        startedAt,
        expiresAt,
        status: 'in_progress',
        totalMarks: questionOrder.length,
      });
    }

    const sanitizedQuestions = attempt.questionOrder
      .map((rawId) => {
        const qId = rawId.toString();
        const q = questionsById.get(qId);
        if (!q) return null;
        const optOrder =
          attempt.optionOrders instanceof Map
            ? attempt.optionOrders.get(qId)
            : attempt.optionOrders?.[qId];
        return sanitizeQuestionForStudent(q, optOrder || [0, 1, 2, 3]);
      })
      .filter(Boolean);

    const remainingSeconds = Math.max(
      0,
      Math.floor((new Date(attempt.expiresAt).getTime() - Date.now()) / 1000)
    );

    res.json({
      attemptId: attempt._id,
      quiz: {
        _id: quiz._id,
        title: quiz.title,
        courseTitle: quiz.course.title,
        courseId: quiz.course._id,
        durationMinutes: quiz.durationMinutes,
        passingScore: quiz.passingScore,
      },
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      remainingSeconds,
      questions: sanitizedQuestions,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:attemptId/submit', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const attempt = await Attempt.findOne({ _id: req.params.attemptId, student: req.user._id });
    if (!attempt) {
      return res.status(404).json({ error: 'Quiz attempt not found.' });
    }

    if (attempt.status !== 'in_progress') {
      return res.json({ attempt, alreadySubmitted: true });
    }

    const quiz = await Quiz.findById(attempt.quiz).lean();
    const questions = await Question.find({ _id: { $in: attempt.questionOrder } }).lean();
    const questionsById = new Map(questions.map((q) => [q._id.toString(), q]));

    const submittedAnswers = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
    const now = new Date();

    const graded = gradeAttempt({
      questionOrder: attempt.questionOrder,
      optionOrdersMap: attempt.optionOrders,
      questionsById,
      submittedAnswers,
      expiresAt: attempt.expiresAt,
      passingScore: quiz?.passingScore || 60,
      now,
      graceSeconds: env.quizGraceSeconds,
    });

    if (graded.isExpired) {
      await AuditLog.create({
        course: attempt.course,
        quiz: attempt.quiz,
        user: req.user._id,
        eventType: 'late_submit_blocked',
        severity: 'warning',
        title: `Late quiz submission blocked (${req.user.email})`,
        detail: `Submitted after timer expiry (${new Date(attempt.expiresAt).toISOString()}). Attempt finalized with score 0.`,
      });

      attempt.status = 'expired';
      attempt.submittedAt = now;
      attempt.score = 0;
      attempt.totalMarks = graded.totalMarks;
      attempt.percentage = 0;
      attempt.passed = false;
      attempt.breakdown = graded.breakdown.map((b) => ({
        ...b,
        selectedIndex: null,
        isCorrect: false,
      }));
      await attempt.save();

      return res.status(400).json({
        error: 'Time expired before submission was received by the server. Attempt closed.',
        attempt,
      });
    }

    attempt.answers = graded.canonicalAnswers;
    attempt.score = graded.score;
    attempt.totalMarks = graded.totalMarks;
    attempt.percentage = graded.percentage;
    attempt.passed = graded.passed;
    attempt.breakdown = graded.breakdown;
    attempt.submittedAt = now;
    attempt.status = 'submitted';
    await attempt.save();

    res.json({ attempt });
  } catch (err) {
    next(err);
  }
});

router.get('/my', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const attempts = await Attempt.find({ student: req.user._id })
      .populate('course', 'title category')
      .populate('quiz', 'title durationMinutes passingScore')
      .sort({ createdAt: -1 })
      .lean();

    const insights = buildPerformanceInsights(attempts);
    res.json({ attempts, insights });
  } catch (err) {
    next(err);
  }
});

router.get('/:attemptId', requireAuth, async (req, res, next) => {
  try {
    const attempt = await Attempt.findById(req.params.attemptId)
      .populate('course', 'title instructor')
      .populate('quiz', 'title durationMinutes passingScore')
      .lean();

    if (!attempt) {
      return res.status(404).json({ error: 'Attempt not found.' });
    }

    const isStudentOwner = attempt.student.toString() === req.user._id.toString();
    const isCourseInstructor = attempt.course?.instructor?.toString() === req.user._id.toString();
    if (!isStudentOwner && !isCourseInstructor) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    if (attempt.status === 'in_progress' && isStudentOwner) {
      return res.status(400).json({ error: 'Attempt is still in progress.' });
    }

    res.json({ attempt });
  } catch (err) {
    next(err);
  }
});

export default router;
