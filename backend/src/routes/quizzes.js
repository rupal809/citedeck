import express from 'express';
import { z } from 'zod';
import { Course } from '../models/Course.js';
import { Material } from '../models/Material.js';
import { Quiz } from '../models/Quiz.js';
import { Question } from '../models/Question.js';
import { Enrollment } from '../models/Enrollment.js';
import { AuditLog } from '../models/AuditLog.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { generateQuestionsFromChunks } from '../services/aiGenerator.js';
import { validateQuestionQuality } from '../services/qualityValidator.js';

const router = express.Router();

const generateQuizSchema = z.object({
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().max(600).optional(),
  materialId: z.string().optional(),
  questionCount: z.number().int().min(1).max(15).default(6),
  durationMinutes: z.number().int().min(1).max(180).default(10),
  passingScore: z.number().int().min(1).max(100).default(60),
  difficultyMix: z
    .object({
      easy: z.number().min(0).max(100),
      medium: z.number().min(0).max(100),
      hard: z.number().min(0).max(100),
    })
    .default({ easy: 40, medium: 40, hard: 20 }),
  targetTopics: z.array(z.string().trim().min(1)).optional(),
});

const generateMoreSchema = z.object({
  count: z.number().int().min(1).max(8).default(2),
  targetTopics: z.array(z.string().trim().min(1)).default([]),
  difficultyMix: z
    .object({
      easy: z.number().min(0).max(100),
      medium: z.number().min(0).max(100),
      hard: z.number().min(0).max(100),
    })
    .default({ easy: 30, medium: 40, hard: 30 }),
});

const updateQuestionSchema = z.object({
  prompt: z.string().trim().min(8).max(800).optional(),
  options: z.array(z.string().trim().min(1).max(300)).length(4).optional(),
  correctIndex: z.number().int().min(0).max(3).optional(),
  explanation: z.string().trim().max(1000).optional(),
  topic: z.string().trim().min(1).max(80).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  reviewStatus: z.enum(['pending', 'approved', 'flagged']).optional(),
});

async function persistValidatedQuestions({
  candidates,
  chunkMap,
  quiz,
  courseId,
  existingPrompts,
  userId,
}) {
  const savedQuestions = [];
  const runningPrompts = [...existingPrompts];
  let flaggedCount = 0;
  let lowGroundingCount = 0;

  for (const cand of candidates) {
    const check = validateQuestionQuality(cand, chunkMap, runningPrompts);
    if (!check.valid || !check.question) {
      flaggedCount += 1;
      await AuditLog.create({
        course: courseId,
        quiz: quiz._id,
        user: userId,
        eventType: 'quality_flagged',
        severity: 'warning',
        title: 'AI output rejected by schema validation',
        detail: check.quality.checks[0]?.detail || 'Invalid question format.',
      });
      continue;
    }

    const q = check.question;
    const citedChunk = check.citedChunk;

    const doc = await Question.create({
      quiz: quiz._id,
      course: courseId,
      material: citedChunk?.materialId || quiz.material || null,
      prompt: q.prompt,
      options: q.options,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      topic: q.topic || citedChunk?.topic || 'General',
      difficulty: q.difficulty,
      citation: {
        materialName: citedChunk?.materialName || '',
        chunkId: citedChunk?.chunkId || q.chunkId,
        pageOrSection: citedChunk?.pageOrSection || '',
        quote: q.sourceQuote,
        groundingScore: check.groundingScore,
      },
      quality: check.quality,
      reviewStatus: check.reviewStatus,
    });

    runningPrompts.push(q.prompt);
    savedQuestions.push(doc);

    if (check.groundingScore < 65) {
      lowGroundingCount += 1;
      await AuditLog.create({
        course: courseId,
        quiz: quiz._id,
        user: userId,
        eventType: 'low_grounding',
        severity: 'warning',
        title: 'Low-grounding AI question flagged for review',
        detail: `Quote match was ${check.groundingScore}% against chunk ${q.chunkId}. Blocked from auto-approval.`,
        snippet: q.prompt.slice(0, 180),
      });
    } else if (check.reviewStatus === 'flagged') {
      flaggedCount += 1;
    }
  }

  return { savedQuestions, flaggedCount, lowGroundingCount };
}

router.post('/course/:courseId/generate', requireAuth, requireRole('instructor'), async (req, res, next) => {
  try {
    const parsed = generateQuizSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid quiz config.' });
    }

    const course = await Course.findOne({ _id: req.params.courseId, instructor: req.user._id });
    if (!course) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    const matFilter = { course: course._id };
    if (parsed.data.materialId) matFilter._id = parsed.data.materialId;

    const materials = await Material.find(matFilter).lean();
    if (materials.length === 0) {
      return res.status(400).json({ error: 'Upload at least one PDF, DOCX, or DOC study material first.' });
    }

    const combinedChunks = [];
    const chunkMap = new Map();
    for (const mat of materials) {
      for (const ch of mat.chunks || []) {
        const enriched = {
          ...ch,
          materialId: mat._id,
          materialName: mat.originalName,
        };
        combinedChunks.push(enriched);
        chunkMap.set(ch.chunkId, enriched);
      }
    }

    const aiResult = await generateQuestionsFromChunks({
      chunks: combinedChunks,
      count: parsed.data.questionCount,
      difficultyMix: parsed.data.difficultyMix,
      targetTopics: parsed.data.targetTopics || [],
    });

    const quiz = await Quiz.create({
      course: course._id,
      material: materials.length === 1 ? materials[0]._id : null,
      title: parsed.data.title,
      description: parsed.data.description || '',
      durationMinutes: parsed.data.durationMinutes,
      passingScore: parsed.data.passingScore,
      generationMode: aiResult.mode,
      difficultyMix: parsed.data.difficultyMix,
      createdBy: req.user._id,
    });

    const { savedQuestions, flaggedCount, lowGroundingCount } = await persistValidatedQuestions({
      candidates: aiResult.candidates,
      chunkMap,
      quiz,
      courseId: course._id,
      existingPrompts: [],
      userId: req.user._id,
    });

    await AuditLog.create({
      course: course._id,
      quiz: quiz._id,
      user: req.user._id,
      eventType: 'quiz_generated',
      severity: 'info',
      title: `Quiz draft generated: "${quiz.title}"`,
      detail: `Mode: ${aiResult.mode} · Saved ${savedQuestions.length} question(s) · Flagged: ${flaggedCount} · Low grounding: ${lowGroundingCount}.`,
    });

    res.status(201).json({
      quiz,
      questions: savedQuestions,
      generationMode: aiResult.mode,
      warning: aiResult.warning,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:quizId/generate-more', requireAuth, requireRole('instructor'), async (req, res, next) => {
  try {
    const parsed = generateMoreSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input.' });
    }

    const quiz = await Quiz.findById(req.params.quizId).populate('course', 'instructor');
    if (!quiz || quiz.course.instructor.toString() !== req.user._id.toString()) {
      return res.status(404).json({ error: 'Quiz not found.' });
    }

    const materials = await Material.find({ course: quiz.course._id }).lean();
    const combinedChunks = [];
    const chunkMap = new Map();
    for (const mat of materials) {
      for (const ch of mat.chunks || []) {
        const enriched = { ...ch, materialId: mat._id, materialName: mat.originalName };
        combinedChunks.push(enriched);
        chunkMap.set(ch.chunkId, enriched);
      }
    }

    const existingQuestions = await Question.find({ quiz: quiz._id }).select('prompt').lean();
    const existingPrompts = existingQuestions.map((q) => q.prompt);

    const aiResult = await generateQuestionsFromChunks({
      chunks: combinedChunks,
      count: parsed.data.count,
      difficultyMix: parsed.data.difficultyMix,
      targetTopics: parsed.data.targetTopics,
      existingPrompts,
    });

    const { savedQuestions } = await persistValidatedQuestions({
      candidates: aiResult.candidates,
      chunkMap,
      quiz,
      courseId: quiz.course._id,
      existingPrompts,
      userId: req.user._id,
    });

    res.status(201).json({
      addedQuestions: savedQuestions,
      generationMode: aiResult.mode,
      warning: aiResult.warning,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:quizId', requireAuth, async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.quizId)
      .populate('course', 'title instructor isPublished')
      .lean();
    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found.' });
    }

    const isOwner = quiz.course.instructor.toString() === req.user._id.toString();

    if (isOwner) {
      const questions = await Question.find({ quiz: quiz._id }).sort({ createdAt: 1 }).lean();
      return res.json({ quiz, questions });
    }

    // Student view: strictly metadata only — never leak question answers or prompts before attempt start
    const enrolled = await Enrollment.findOne({ course: quiz.course._id, student: req.user._id }).lean();
    if (!enrolled || !quiz.isPublished || !quiz.course.isPublished) {
      return res.status(403).json({ error: 'You are not authorized to access this quiz.' });
    }

    const approvedCount = await Question.countDocuments({ quiz: quiz._id, reviewStatus: 'approved' });
    return res.json({ quiz, questionCount: approvedCount });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:quizId', requireAuth, requireRole('instructor'), async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().trim().min(3).max(140).optional(),
      description: z.string().trim().max(600).optional(),
      durationMinutes: z.number().int().min(1).max(180).optional(),
      passingScore: z.number().int().min(1).max(100).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update.' });
    }

    const quiz = await Quiz.findById(req.params.quizId).populate('course', 'instructor');
    if (!quiz || quiz.course.instructor.toString() !== req.user._id.toString()) {
      return res.status(404).json({ error: 'Quiz not found.' });
    }

    Object.assign(quiz, parsed.data);
    await quiz.save();
    res.json({ quiz });
  } catch (err) {
    next(err);
  }
});

router.post('/:quizId/publish', requireAuth, requireRole('instructor'), async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.quizId).populate('course', 'instructor');
    if (!quiz || quiz.course.instructor.toString() !== req.user._id.toString()) {
      return res.status(404).json({ error: 'Quiz not found.' });
    }

    const questions = await Question.find({ quiz: quiz._id }).lean();
    const approvedCount = questions.filter((q) => q.reviewStatus === 'approved').length;
    const unreviewedFlagged = questions.filter((q) => q.reviewStatus === 'flagged').length;

    if (approvedCount === 0) {
      return res.status(400).json({
        error: 'Approve at least 1 question before publishing this quiz.',
      });
    }

    if (unreviewedFlagged > 0 && req.body?.confirmIgnoreFlagged !== true) {
      return res.status(400).json({
        error: `${unreviewedFlagged} flagged question(s) are still unreviewed. Fix/approve or delete them first (only approved questions appear to students).`,
        unreviewedFlagged,
      });
    }

    quiz.isPublished = true;
    quiz.publishedAt = new Date();
    await quiz.save();

    await AuditLog.create({
      course: quiz.course._id,
      quiz: quiz._id,
      user: req.user._id,
      eventType: 'quiz_published',
      severity: 'info',
      title: `Quiz published: "${quiz.title}"`,
      detail: `Published with ${approvedCount} approved question(s).`,
    });

    res.json({ quiz, approvedCount });
  } catch (err) {
    next(err);
  }
});

router.post('/:quizId/approve-passing', requireAuth, requireRole('instructor'), async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.quizId).populate('course', 'instructor');
    if (!quiz || quiz.course.instructor.toString() !== req.user._id.toString()) {
      return res.status(404).json({ error: 'Quiz not found.' });
    }

    const result = await Question.updateMany(
      { quiz: quiz._id, 'quality.status': 'pass', reviewStatus: 'pending' },
      { $set: { reviewStatus: 'approved' } }
    );

    res.json({ approvedCount: result.modifiedCount });
  } catch (err) {
    next(err);
  }
});

router.patch('/questions/:questionId', requireAuth, requireRole('instructor'), async (req, res, next) => {
  try {
    const parsed = updateQuestionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid question edit.' });
    }

    const question = await Question.findById(req.params.questionId).populate('course', 'instructor');
    if (!question || question.course.instructor.toString() !== req.user._id.toString()) {
      return res.status(404).json({ error: 'Question not found.' });
    }

    const contentEdited =
      parsed.data.prompt !== undefined ||
      parsed.data.options !== undefined ||
      parsed.data.correctIndex !== undefined ||
      parsed.data.explanation !== undefined;

    Object.assign(question, parsed.data);
    if (contentEdited) {
      question.editedByInstructor = true;
    }

    // Re-run quality checks after instructor edits content
    if (contentEdited && question.material) {
      const material = await Material.findById(question.material).lean();
      if (material) {
        const chunkMap = new Map(material.chunks.map((c) => [c.chunkId, c]));
        const siblings = await Question.find({ quiz: question.quiz, _id: { $ne: question._id } })
          .select('prompt')
          .lean();
        const check = validateQuestionQuality(
          {
            prompt: question.prompt,
            options: question.options,
            correctIndex: question.correctIndex,
            explanation: question.explanation || 'Instructor-verified explanation.',
            topic: question.topic,
            difficulty: question.difficulty,
            chunkId: question.citation.chunkId,
            sourceQuote: question.citation.quote,
          },
          chunkMap,
          siblings.map((s) => s.prompt)
        );
        question.citation.groundingScore = check.groundingScore;
        question.quality = check.quality;
      }
    }

    await question.save();
    res.json({ question });
  } catch (err) {
    next(err);
  }
});

router.delete('/questions/:questionId', requireAuth, requireRole('instructor'), async (req, res, next) => {
  try {
    const question = await Question.findById(req.params.questionId).populate('course', 'instructor');
    if (!question || question.course.instructor.toString() !== req.user._id.toString()) {
      return res.status(404).json({ error: 'Question not found.' });
    }
    await question.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
