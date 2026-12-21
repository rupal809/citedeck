import express from 'express';
import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { z } from 'zod';
import { env } from '../config/env.js';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { Material } from '../models/Material.js';
import { Quiz } from '../models/Quiz.js';
import { Question } from '../models/Question.js';
import { Attempt } from '../models/Attempt.js';
import { AuditLog } from '../models/AuditLog.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { buildPerformanceInsights, buildTopicCoverage } from '../services/analytics.js';
import { getFileExtension, validateImageMagicBytes } from '../services/fileParser.js';

const router = express.Router();

const coverUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
});

const COVERS_DIR = path.join(env.privateUploadsDir, 'covers');

const createCourseSchema = z.object({
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(10).max(1200),
  category: z.string().trim().min(2).max(60).optional(),
});

const updateCourseSchema = z.object({
  title: z.string().trim().min(3).max(140).optional(),
  description: z.string().trim().min(10).max(1200).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  isPublished: z.boolean().optional(),
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const isInstructor = req.user.role === 'instructor';
    const query = isInstructor ? { instructor: req.user._id } : { isPublished: true };

    const courses = await Course.find(query)
      .populate('instructor', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    const courseIds = courses.map((c) => c._id);

    const [enrollments, materials, quizzes, myEnrollments] = await Promise.all([
      Enrollment.aggregate([
        { $match: { course: { $in: courseIds } } },
        { $group: { _id: '$course', count: { $sum: 1 } } },
      ]),
      Material.aggregate([
        { $match: { course: { $in: courseIds } } },
        {
          $group: {
            _id: '$course',
            count: { $sum: 1 },
            flaggedCount: {
              $sum: { $cond: [{ $eq: ['$securitySummary.status', 'sanitized'] }, 1, 0] },
            },
          },
        },
      ]),
      Quiz.aggregate([
        {
          $match: {
            course: { $in: courseIds },
            ...(isInstructor ? {} : { isPublished: true }),
          },
        },
        { $group: { _id: '$course', count: { $sum: 1 } } },
      ]),
      isInstructor
        ? []
        : Enrollment.find({ student: req.user._id, course: { $in: courseIds } }).lean(),
    ]);

    const enrollMap = new Map(enrollments.map((e) => [e._id.toString(), e.count]));
    const matMap = new Map(materials.map((m) => [m._id.toString(), m]));
    const quizMap = new Map(quizzes.map((q) => [q._id.toString(), q.count]));
    const mySet = new Set(myEnrollments.map((e) => e.course.toString()));

    const enriched = courses.map((course) => {
      const id = course._id.toString();
      const matStats = matMap.get(id);
      return {
        ...course,
        stats: {
          students: enrollMap.get(id) || 0,
          materials: matStats?.count || 0,
          sanitizedMaterials: matStats?.flaggedCount || 0,
          quizzes: quizMap.get(id) || 0,
        },
        isEnrolled: isInstructor ? false : mySet.has(id),
      };
    });

    res.json({ courses: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireRole('instructor'), async (req, res, next) => {
  try {
    const parsed = createCourseSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid course details.' });
    }

    const course = await Course.create({
      ...parsed.data,
      instructor: req.user._id,
    });

    res.status(201).json({ course });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.id).populate('instructor', 'name email').lean();
    if (!course) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    const isOwner = course.instructor._id.toString() === req.user._id.toString();
    if (req.user.role === 'instructor' && !isOwner) {
      return res.status(403).json({ error: 'You do not manage this course.' });
    }
    if (req.user.role === 'student' && !course.isPublished) {
      return res.status(403).json({ error: 'This course is not published yet.' });
    }

    const enrollment =
      req.user.role === 'student'
        ? await Enrollment.findOne({ course: course._id, student: req.user._id }).lean()
        : null;

    const [materials, quizzes, questions, studentCount] = await Promise.all([
      Material.find({ course: course._id })
        .select('-chunks')
        .sort({ createdAt: -1 })
        .lean(),
      Quiz.find({
        course: course._id,
        ...(isOwner ? {} : { isPublished: true }),
      })
        .sort({ createdAt: -1 })
        .lean(),
      Question.find({ course: course._id }).select('quiz topic difficulty reviewStatus quality.score').lean(),
      Enrollment.countDocuments({ course: course._id }),
    ]);

    const questionStatsByQuiz = new Map();
    for (const q of questions) {
      const qId = q.quiz.toString();
      if (!questionStatsByQuiz.has(qId)) {
        questionStatsByQuiz.set(qId, { total: 0, approved: 0, flagged: 0, pending: 0 });
      }
      const st = questionStatsByQuiz.get(qId);
      st.total += 1;
      if (q.reviewStatus === 'approved') st.approved += 1;
      else if (q.reviewStatus === 'flagged') st.flagged += 1;
      else st.pending += 1;
    }

    const enrichedQuizzes = quizzes.map((qz) => ({
      ...qz,
      questionStats: questionStatsByQuiz.get(qz._id.toString()) || {
        total: 0,
        approved: 0,
        flagged: 0,
        pending: 0,
      },
    }));

    const coverage = isOwner ? buildTopicCoverage(materials, questions) : null;

    // For students, show past attempts per quiz
    let myAttempts = [];
    if (req.user.role === 'student' && enrollment) {
      myAttempts = await Attempt.find({ course: course._id, student: req.user._id })
        .select('quiz status score totalMarks percentage passed startedAt submittedAt expiresAt')
        .sort({ createdAt: -1 })
        .lean();
    }

    res.json({
      course: {
        ...course,
        isEnrolled: Boolean(enrollment),
        studentCount,
      },
      materials:
        isOwner || enrollment
          ? materials
          : materials.map((m) => ({
              _id: m._id,
              originalName: m.originalName,
              extension: m.extension,
              wordCount: m.wordCount,
              topics: m.topics,
              locked: true,
            })),
      quizzes: enrichedQuizzes,
      coverage,
      myAttempts,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireAuth, requireRole('instructor'), async (req, res, next) => {
  try {
    const parsed = updateCourseSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update data.' });
    }

    const course = await Course.findOne({ _id: req.params.id, instructor: req.user._id });
    if (!course) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    Object.assign(course, parsed.data);
    if (parsed.data.isPublished === true && !course.publishedAt) {
      course.publishedAt = new Date();
    }
    await course.save();

    res.json({ course });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/cover',
  requireAuth,
  requireRole('instructor'),
  coverUpload.single('cover'),
  async (req, res, next) => {
    try {
      const course = await Course.findOne({ _id: req.params.id, instructor: req.user._id });
      if (!course) {
        return res.status(404).json({ error: 'Course not found.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'Please select a JPG, PNG, or WebP image.' });
      }

      const check = validateImageMagicBytes(req.file.buffer);
      if (!check.valid) {
        await AuditLog.create({
          course: course._id,
          user: req.user._id,
          eventType: 'file_rejected',
          severity: 'warning',
          title: `Rejected unsafe cover image: ${path.basename(req.file.originalname).slice(0, 80)}`,
          detail: check.reason,
        });
        return res.status(400).json({ error: check.reason });
      }

      // Store validated image bytes directly in MongoDB (select: false) so covers survive ephemeral container restarts
      const newKey = `${crypto.randomUUID()}.${check.ext}`;
      course.coverImageKey = newKey;
      course.coverImageData = req.file.buffer;
      course.coverMimeType = check.mimeType;
      course.coverUpdatedAt = new Date();
      await course.save();

      // Strip binary buffer from API JSON response
      const safeCourse = course.toObject();
      delete safeCourse.coverImageData;
      return res.json({ course: safeCourse });
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/:id/cover', async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.id)
      .select('+coverImageData coverImageKey coverMimeType isPublished')
      .lean();
    if (!course || (!course.coverImageData && !course.coverImageKey)) {
      return res.status(404).json({ error: 'Cover image not found.' });
    }

    res.setHeader('Content-Type', course.coverMimeType || 'image/jpeg');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=3600');

    // Primary: persistent MongoDB buffer
    if (course.coverImageData) {
      const buf = Buffer.isBuffer(course.coverImageData)
        ? course.coverImageData
        : course.coverImageData.buffer
          ? Buffer.from(course.coverImageData.buffer)
          : Buffer.from(course.coverImageData);
      return res.send(buf);
    }

    // Legacy fallback: local disk file (for covers uploaded prior to DB migration)
    const fullPath = path.resolve(COVERS_DIR, path.basename(course.coverImageKey));
    if (!fullPath.startsWith(COVERS_DIR)) {
      return res.status(400).json({ error: 'Invalid cover reference.' });
    }

    try {
      await fs.access(fullPath);
    } catch {
      return res.status(404).json({ error: 'Cover image file missing.' });
    }

    return res.sendFile(fullPath);
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id/cover', requireAuth, requireRole('instructor'), async (req, res, next) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, instructor: req.user._id });
    if (!course) {
      return res.status(404).json({ error: 'Course not found.' });
    }
    if (course.coverImageKey) {
      await fs.unlink(path.join(COVERS_DIR, path.basename(course.coverImageKey))).catch(() => {});
    }
    course.coverImageKey = null;
    course.coverImageData = null;
    course.coverMimeType = null;
    course.coverUpdatedAt = null;
    await course.save();

    const safeCourse = course.toObject();
    delete safeCourse.coverImageData;
    return res.json({ course: safeCourse });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('instructor'), async (req, res, next) => {
  try {
    const course = await Course.findOneAndDelete({ _id: req.params.id, instructor: req.user._id });
    if (!course) {
      return res.status(404).json({ error: 'Course not found.' });
    }
    await Promise.all([
      Enrollment.deleteMany({ course: course._id }),
      Material.deleteMany({ course: course._id }),
      Quiz.deleteMany({ course: course._id }),
      Question.deleteMany({ course: course._id }),
      Attempt.deleteMany({ course: course._id }),
      AuditLog.deleteMany({ course: course._id }),
    ]);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/enroll', requireAuth, requireRole('student'), async (req, res, next) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, isPublished: true });
    if (!course) {
      return res.status(404).json({ error: 'Published course not found.' });
    }

    const enrollment = await Enrollment.findOneAndUpdate(
      { course: course._id, student: req.user._id },
      { $setOnInsert: { enrolledAt: new Date() } },
      { upsert: true, new: true }
    );

    res.status(201).json({ enrollment, message: `Enrolled in "${course.title}".` });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/coverage', requireAuth, requireRole('instructor'), async (req, res, next) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, instructor: req.user._id }).lean();
    if (!course) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    const [materials, questions] = await Promise.all([
      Material.find({ course: course._id }).select('topics').lean(),
      Question.find({ course: course._id }).select('topic difficulty reviewStatus').lean(),
    ]);

    res.json({ coverage: buildTopicCoverage(materials, questions) });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/insights', requireAuth, requireRole('instructor'), async (req, res, next) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, instructor: req.user._id }).lean();
    if (!course) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    const attempts = await Attempt.find({ course: course._id })
      .populate('student', 'name email')
      .populate('quiz', 'title')
      .sort({ submittedAt: -1 })
      .lean();

    const insights = buildPerformanceInsights(attempts);
    res.json({
      insights,
      recentAttempts: attempts
        .filter((a) => a.status !== 'in_progress')
        .slice(0, 12)
        .map((a) => ({
          _id: a._id,
          studentName: a.student?.name || 'Student',
          quizTitle: a.quiz?.title || 'Quiz',
          score: a.score,
          totalMarks: a.totalMarks,
          percentage: a.percentage,
          passed: a.passed,
          status: a.status,
          submittedAt: a.submittedAt,
        })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
