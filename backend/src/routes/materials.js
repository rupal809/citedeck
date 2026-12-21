import express from 'express';
import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env.js';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { Material } from '../models/Material.js';
import { AuditLog } from '../models/AuditLog.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  chunkAndExtractTopics,
  computeSha256,
  extractRawTextFromBuffer,
  getFileExtension,
  validateFileMagicBytes,
} from '../services/fileParser.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadBytes },
});

const MIME_BY_EXT = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
};

router.post(
  '/course/:courseId/upload',
  requireAuth,
  requireRole('instructor'),
  upload.single('file'),
  async (req, res, next) => {
    try {
      const course = await Course.findOne({ _id: req.params.courseId, instructor: req.user._id });
      if (!course) {
        return res.status(404).json({ error: 'Course not found.' });
      }

      if (!req.file) {
        return res.status(400).json({ error: 'Please select a PDF, DOCX, or DOC file to upload.' });
      }

      const originalName = path.basename(req.file.originalname).slice(0, 200);
      const ext = getFileExtension(originalName);
      const magicCheck = validateFileMagicBytes(req.file.buffer, ext);

      if (!magicCheck.valid) {
        await AuditLog.create({
          course: course._id,
          user: req.user._id,
          eventType: 'file_rejected',
          severity: 'warning',
          title: `Rejected unsafe file upload: ${originalName}`,
          detail: magicCheck.reason,
          snippet: `Extension: .${ext || 'none'}, Size: ${req.file.size} bytes`,
        });
        return res.status(400).json({ error: magicCheck.reason });
      }

      let extracted;
      try {
        extracted = await extractRawTextFromBuffer(req.file.buffer, ext);
      } catch (parseErr) {
        return res.status(400).json({
          error: `Could not parse the uploaded ${ext.toUpperCase()} file. Please ensure it is not password-protected or corrupted.`,
        });
      }

      if (!extracted.text || extracted.text.trim().length < 40) {
        return res.status(400).json({
          error: 'No readable text found in this document (scanned image PDFs need OCR).',
        });
      }

      const processed = chunkAndExtractTopics(extracted.text);
      if (processed.chunks.length === 0) {
        return res.status(400).json({ error: 'Document did not contain enough text to create study chunks.' });
      }

      // Store binary outside public directory under an unguessable UUID name
      await fs.mkdir(env.privateUploadsDir, { recursive: true });
      const storageKey = `${crypto.randomUUID()}.${ext}`;
      const diskPath = path.join(env.privateUploadsDir, storageKey);
      await fs.writeFile(diskPath, req.file.buffer);

      const sha256 = computeSha256(req.file.buffer);

      const material = await Material.create({
        course: course._id,
        uploadedBy: req.user._id,
        originalName,
        storageKey,
        extension: ext,
        mimeType: MIME_BY_EXT[ext] || 'application/octet-stream',
        sizeBytes: req.file.size,
        sha256,
        wordCount: processed.wordCount,
        chunks: processed.chunks,
        topics: processed.topics,
        securitySummary: processed.securitySummary,
      });

      // Log Layer 1 prompt injection or invisible-character findings
      if (processed.securitySummary.injectionCount > 0) {
        await AuditLog.create({
          course: course._id,
          material: material._id,
          user: req.user._id,
          eventType: 'injection_blocked',
          severity: 'critical',
          title: `Prompt injection neutralized in ${originalName}`,
          detail: `Blocked ${processed.securitySummary.injectionCount} suspicious directive(s) across ${processed.securitySummary.flaggedChunks} chunk(s). Patterns: ${processed.securityFindings.patterns.join(', ')}.`,
          snippet: processed.securityFindings.snippets[0]?.snippet || '',
        });
      } else if (processed.securitySummary.hiddenCharsRemoved > 0) {
        await AuditLog.create({
          course: course._id,
          material: material._id,
          user: req.user._id,
          eventType: 'hidden_chars_stripped',
          severity: 'warning',
          title: `Invisible Unicode characters stripped from ${originalName}`,
          detail: `Removed ${processed.securitySummary.hiddenCharsRemoved} hidden/zero-width character(s) before indexing.`,
        });
      }

      res.status(201).json({
        material: {
          ...material.toObject(),
          chunks: undefined,
        },
        securitySummary: processed.securitySummary,
        securityFindings: processed.securityFindings,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id/chunks', requireAuth, async (req, res, next) => {
  try {
    const material = await Material.findById(req.params.id).populate('course', 'instructor isPublished').lean();
    if (!material) {
      return res.status(404).json({ error: 'Study material not found.' });
    }

    const isOwner = material.course.instructor.toString() === req.user._id.toString();
    if (!isOwner) {
      const enrolled = await Enrollment.findOne({ course: material.course._id, student: req.user._id }).lean();
      if (!enrolled || !material.course.isPublished) {
        await AuditLog.create({
          course: material.course._id,
          material: material._id,
          user: req.user._id,
          eventType: 'unauthorized_access',
          severity: 'warning',
          title: `Unauthorized material chunk access blocked`,
          detail: `${req.user.email} tried to view "${material.originalName}" without enrollment.`,
        });
        return res.status(403).json({ error: 'Enroll in this course to access study materials.' });
      }
    }

    res.json({
      material: {
        _id: material._id,
        originalName: material.originalName,
        extension: material.extension,
        topics: material.topics,
        wordCount: material.wordCount,
        securitySummary: material.securitySummary,
        chunks: material.chunks,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/download', requireAuth, async (req, res, next) => {
  try {
    const material = await Material.findById(req.params.id).populate('course', 'instructor isPublished').lean();
    if (!material) {
      return res.status(404).json({ error: 'Study material not found.' });
    }

    const isOwner = material.course.instructor.toString() === req.user._id.toString();
    if (!isOwner) {
      const enrolled = await Enrollment.findOne({ course: material.course._id, student: req.user._id }).lean();
      if (!enrolled || !material.course.isPublished) {
        return res.status(403).json({ error: 'Enroll in this course to download this file.' });
      }
    }

    const safeFileName = path.basename(material.storageKey);
    const fullPath = path.resolve(env.privateUploadsDir, safeFileName);
    if (!fullPath.startsWith(env.privateUploadsDir)) {
      return res.status(400).json({ error: 'Invalid file reference.' });
    }

    try {
      await fs.access(fullPath);
    } catch {
      return res.status(404).json({ error: 'Stored file binary is missing on disk.' });
    }

    const safeDownloadName = material.originalName.replace(/["\r\n]/g, '_');
    res.setHeader('Content-Type', material.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(fullPath);
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('instructor'), async (req, res, next) => {
  try {
    const material = await Material.findById(req.params.id).populate('course', 'instructor');
    if (!material || material.course.instructor.toString() !== req.user._id.toString()) {
      return res.status(404).json({ error: 'Study material not found.' });
    }

    const fullPath = path.resolve(env.privateUploadsDir, path.basename(material.storageKey));
    await fs.unlink(fullPath).catch(() => {});
    await material.deleteOne();

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
