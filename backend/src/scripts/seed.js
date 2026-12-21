import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { Material } from '../models/Material.js';
import { Quiz } from '../models/Quiz.js';
import { Question } from '../models/Question.js';
import { Attempt } from '../models/Attempt.js';
import { AuditLog } from '../models/AuditLog.js';
import { chunkAndExtractTopics, computeSha256, extractRawTextFromBuffer } from '../services/fileParser.js';
import { validateQuestionQuality } from '../services/qualityValidator.js';
import { buildAttemptOrder, gradeAttempt } from '../services/quizEngine.js';

async function runSeed() {
  await connectDB();

  console.log('[CiteDeck Seed] Preparing demo accounts, course, verified quiz & audit trail...');

  const instructorEmail = 'instructor@citedeck.dev';
  const studentEmail = 'student@citedeck.dev';

  let instructor = await User.findOne({ email: instructorEmail });
  if (!instructor) {
    instructor = await User.create({
      name: 'Prof. Ananya Verma',
      email: instructorEmail,
      passwordHash: await bcrypt.hash('DemoPass123!', 10),
      role: 'instructor',
    });
  }

  let student = await User.findOne({ email: studentEmail });
  if (!student) {
    student = await User.create({
      name: 'Rupal Agarwal',
      email: studentEmail,
      passwordHash: await bcrypt.hash('DemoPass123!', 10),
      role: 'student',
    });
  }

  const existingCourse = await Course.findOne({
    title: 'Applied Web Security & Database Engineering',
    instructor: instructor._id,
  });

  if (existingCourse) {
    console.log('[CiteDeck Seed] Demo course already exists — skipping duplicate seed.');
    await mongoose.disconnect();
    return;
  }

  const course = await Course.create({
    title: 'Applied Web Security & Database Engineering',
    description:
      'A practical engineering module covering HttpOnly session security, indirect prompt injection defense, MongoDB indexing invariants, and hardened file upload pipelines.',
    category: 'Security & Backend',
    instructor: instructor._id,
    isPublished: true,
    publishedAt: new Date(),
  });

  await Enrollment.create({
    course: course._id,
    student: student._id,
    enrolledAt: new Date(),
  });

  // Load generated sample PDF if present, else use rich inline study notes
  let materialBuffer = null;
  let originalName = 'web_security_notes.pdf';
  let ext = 'pdf';
  let extractedText = '';
  const samplePdfPath = path.join(env.sampleDocsDir, 'web_security_notes.pdf');

  try {
    materialBuffer = await fs.readFile(samplePdfPath);
    const parsed = await extractRawTextFromBuffer(materialBuffer, 'pdf');
    extractedText = parsed.text;
  } catch {
    originalName = 'web_security_notes.pdf';
    extractedText = `
1. Authentication and Session Security
Strong authentication prevents unauthorized access to protected web APIs and sensitive records. Passwords must always be stored using a slow salted adaptive hash such as bcrypt or Argon2 rather than plain text or fast digests like MD5. Storing JWT tokens inside HttpOnly and SameSite cookies protects sessions against theft through cross-site scripting (XSS) attacks because client-side JavaScript cannot read HttpOnly cookies.

2. Prompt Injection Defense
Indirect prompt injection happens when untrusted documents contain hidden commands designed to hijack a large language model. First, input sanitization strips invisible Unicode characters and quarantines suspicious override phrases. Second, randomized XML boundary delimiters isolate untrusted study text from system instructions so data is never treated as executable commands. Third, deterministic output validation checks JSON structure and verbatim quote grounding against the original source chunks.

3. Database Indexing and Normalization
Database normalization organizes related entities to minimize redundant data and avoid update anomalies. Compound unique indexes enforce business invariants directly at the database layer, such as preventing a student from enrolling twice in the same course. B-tree indexes dramatically accelerate read lookups on foreign keys and filter fields, though over-indexing increases write latency.

4. Secure File Upload Handling
Validating only the filename extension is insufficient because attackers can rename executable scripts with a .pdf suffix. Reliable upload handlers inspect true file signatures called magic bytes, such as checking that a PDF begins with %PDF-. Uploaded binaries should be stored outside publicly served static directories under unguessable UUID names to eliminate path traversal risks.
    `.trim();
    materialBuffer = Buffer.from(`%PDF-1.4\n% CiteDeck seed placeholder\n${extractedText}`);
  }

  await fs.mkdir(env.privateUploadsDir, { recursive: true });
  const storageKey = `${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(env.privateUploadsDir, storageKey), materialBuffer);

  const processed = chunkAndExtractTopics(extractedText);

  const material = await Material.create({
    course: course._id,
    uploadedBy: instructor._id,
    originalName,
    storageKey,
    extension: ext,
    mimeType: 'application/pdf',
    sizeBytes: materialBuffer.length,
    sha256: computeSha256(materialBuffer),
    wordCount: processed.wordCount,
    chunks: processed.chunks,
    topics: processed.topics,
    securitySummary: processed.securitySummary,
  });

  const chunkMap = new Map(processed.chunks.map((c) => [c.chunkId, c]));
  const pickChunk = (match, fallbackIdx = 0) =>
    processed.chunks.find((c) => c.topic.toLowerCase().includes(match)) || processed.chunks[fallbackIdx] || processed.chunks[0];

  const cAuth = pickChunk('auth', 0);
  const cPrompt = pickChunk('prompt', 1);
  const cDb = pickChunk('database', 2);
  const cFile = pickChunk('file', 3);

  const publishedQuiz = await Quiz.create({
    course: course._id,
    material: material._id,
    title: 'Module 1: Security & Grounding Mastery',
    description: 'Timed, server-validated assessment covering session security, prompt injection defense, indexing, and upload hardening.',
    durationMinutes: 10,
    passingScore: 60,
    isPublished: true,
    publishedAt: new Date(),
    generationMode: 'gemini',
    difficultyMix: { easy: 33, medium: 50, hard: 17 },
    createdBy: instructor._id,
  });

  const seedQuestions = [
    {
      prompt: 'Why should JWT authentication tokens be stored in HttpOnly cookies rather than localStorage?',
      options: [
        'Client-side JavaScript cannot read HttpOnly cookies, protecting tokens from XSS theft',
        'HttpOnly cookies automatically encrypt all MongoDB database documents',
        'localStorage cannot store strings longer than 32 characters',
        'HttpOnly cookies bypass the need for server-side role checks',
      ],
      correctIndex: 0,
      explanation: 'Storing JWTs in HttpOnly cookies prevents malicious injected scripts from reading the session token via document.cookie or localStorage.',
      topic: cAuth.topic,
      difficulty: 'easy',
      chunkId: cAuth.chunkId,
      sourceQuote: 'Storing JWT tokens inside HttpOnly and SameSite cookies protects sessions against theft through cross-site scripting (XSS) attacks',
    },
    {
      prompt: 'Which password storage approach is recommended in the study notes for protecting user credentials?',
      options: [
        'Plain text inside a private collection',
        'Fast MD5 hash without salt',
        'A slow salted adaptive hash such as bcrypt or Argon2',
        'Base64 encoding before inserting into MongoDB',
      ],
      correctIndex: 2,
      explanation: 'Slow adaptive hashes with unique salts resist brute-force and rainbow-table attacks far better than fast digests or encoding.',
      topic: cAuth.topic,
      difficulty: 'easy',
      chunkId: cAuth.chunkId,
      sourceQuote: 'Passwords must always be stored using a slow salted adaptive hash such as bcrypt or Argon2',
    },
    {
      prompt: 'How do randomized XML boundary delimiters strengthen defense against indirect prompt injection?',
      options: [
        'They compress PDF text to save MongoDB disk space',
        'They isolate untrusted study text from system instructions so data is not treated as commands',
        'They remove all punctuation marks from uploaded documents',
        'They replace the need for any output schema validation',
      ],
      correctIndex: 1,
      explanation: 'Per-request randomized tags prevent embedded text from easily closing the delimiter and impersonating trusted system prompts.',
      topic: cPrompt.topic,
      difficulty: 'medium',
      chunkId: cPrompt.chunkId,
      sourceQuote: 'randomized XML boundary delimiters isolate untrusted study text from system instructions so data is never treated as executable commands',
    },
    {
      prompt: 'What is the trade-off of adding excessive B-tree indexes to a heavily updated collection?',
      options: [
        'Foreign key queries slow down proportionally',
        'Unique constraints stop functioning automatically',
        'Read lookups speed up, but write latency and disk usage increase',
        'All embedded subdocuments are automatically flattened',
      ],
      correctIndex: 2,
      explanation: 'Every insert or update must maintain each index structure, increasing write overhead and storage footprint.',
      topic: cDb.topic,
      difficulty: 'medium',
      chunkId: cDb.chunkId,
      sourceQuote: 'B-tree indexes dramatically accelerate read lookups on foreign keys and filter fields, though over-indexing increases write latency',
    },
    {
      prompt: 'A user uploads a file named lecture.pdf that actually contains an HTML script. Which server-side check catches this spoofed file?',
      options: [
        'Checking only that the filename ends with .pdf',
        'Inspecting true magic bytes to verify the header begins with %PDF-',
        'Allowing any file smaller than 10 MB',
        'Renaming the file inside the React frontend component',
      ],
      correctIndex: 1,
      explanation: 'Extensions are trivially spoofed; inspecting true file signatures (magic bytes) verifies the actual binary format.',
      topic: cFile.topic,
      difficulty: 'hard',
      chunkId: cFile.chunkId,
      sourceQuote: 'Reliable upload handlers inspect true file signatures called magic bytes, such as checking that a PDF begins with %PDF-',
    },
    {
      prompt: 'Why should uploaded study materials be stored outside publicly served static folders under UUID filenames?',
      options: [
        'To allow unauthenticated visitors to browse all PDFs easily',
        'To eliminate path traversal and direct URL enumeration risks',
        'To reduce the size of the PDF binary automatically',
        'To make the frontend bundle load faster on initial visit',
      ],
      correctIndex: 1,
      explanation: 'Private storage paired with UUID keys ensures downloads only happen through authenticated, authorized API endpoints.',
      topic: cFile.topic,
      difficulty: 'medium',
      chunkId: cFile.chunkId,
      sourceQuote: 'Uploaded binaries should be stored outside publicly served static directories under unguessable UUID names to eliminate path traversal',
    },
  ];

  const createdQuestions = [];
  const runningPrompts = [];
  for (const sq of seedQuestions) {
    const check = validateQuestionQuality(sq, chunkMap, runningPrompts);
    const ch = chunkMap.get(sq.chunkId) || cAuth;
    const qDoc = await Question.create({
      quiz: publishedQuiz._id,
      course: course._id,
      material: material._id,
      prompt: sq.prompt,
      options: sq.options,
      correctIndex: sq.correctIndex,
      explanation: sq.explanation,
      topic: sq.topic,
      difficulty: sq.difficulty,
      citation: {
        materialName: material.originalName,
        chunkId: ch.chunkId,
        pageOrSection: ch.pageOrSection,
        quote: sq.sourceQuote,
        groundingScore: check.groundingScore,
      },
      quality: check.quality,
      reviewStatus: 'approved',
    });
    createdQuestions.push(qDoc);
    runningPrompts.push(sq.prompt);
  }

  // Create one draft quiz containing a deliberately ungrounded question to showcase Quality Gate flagging
  const draftQuiz = await Quiz.create({
    course: course._id,
    material: material._id,
    title: 'Draft Review Queue (Quality Gate Demo)',
    description: 'Demonstrates automatic flagging of a low-grounding question before publishing.',
    durationMinutes: 8,
    passingScore: 60,
    isPublished: false,
    generationMode: 'gemini',
    difficultyMix: { easy: 0, medium: 50, hard: 50 },
    createdBy: instructor._id,
  });

  const flaggedCandidate = {
    prompt: 'Which quantum encryption protocol is mandated by RFC 9999 for all Flask cookie sessions?',
    options: [
      'Lattice-TLS 9.0',
      'QubitAuth v3',
      'HyperQuantum HMAC',
      'PhotonWrap SHA-9',
    ],
    correctIndex: 0,
    explanation: 'Deliberate fabricated claim to demonstrate CiteDeck low-grounding interception.',
    topic: cPrompt.topic,
    difficulty: 'hard',
    chunkId: cPrompt.chunkId,
    sourceQuote: 'RFC 9999 requires Lattice-TLS 9.0 quantum encryption on every browser session cookie.',
  };
  const flaggedCheck = validateQuestionQuality(flaggedCandidate, chunkMap, runningPrompts);
  await Question.create({
    quiz: draftQuiz._id,
    course: course._id,
    material: material._id,
    prompt: flaggedCandidate.prompt,
    options: flaggedCandidate.options,
    correctIndex: flaggedCandidate.correctIndex,
    explanation: flaggedCandidate.explanation,
    topic: flaggedCandidate.topic,
    difficulty: flaggedCandidate.difficulty,
    citation: {
      materialName: material.originalName,
      chunkId: cPrompt.chunkId,
      pageOrSection: cPrompt.pageOrSection,
      quote: flaggedCandidate.sourceQuote,
      groundingScore: flaggedCheck.groundingScore,
    },
    quality: flaggedCheck.quality,
    reviewStatus: 'flagged',
  });

  // Seed one completed student attempt so Performance Insights charts look immediately alive
  const { seed, questionOrder, optionOrders } = buildAttemptOrder(createdQuestions.map((q) => q._id));
  const questionsById = new Map(createdQuestions.map((q) => [q._id.toString(), q]));
  const simulatedDisplayAnswers = {};
  questionOrder.forEach((id, idx) => {
    const q = questionsById.get(id);
    const optOrder = optionOrders[id];
    const correctDisplayIdx = optOrder.indexOf(q.correctIndex);
    // Intentionally miss 2 questions (one hard, one medium) so weak spots appear in insights
    simulatedDisplayAnswers[id] = idx >= 4 ? (correctDisplayIdx + 1) % 4 : correctDisplayIdx;
  });

  const startedAt = new Date(Date.now() - 25 * 60 * 1000);
  const expiresAt = new Date(startedAt.getTime() + 10 * 60 * 1000);
  const graded = gradeAttempt({
    questionOrder,
    optionOrdersMap: optionOrders,
    questionsById,
    submittedAnswers: simulatedDisplayAnswers,
    expiresAt,
    passingScore: 60,
    now: new Date(startedAt.getTime() + 6 * 60 * 1000),
  });

  await Attempt.create({
    quiz: publishedQuiz._id,
    course: course._id,
    student: student._id,
    seed,
    questionOrder,
    optionOrders,
    answers: graded.canonicalAnswers,
    startedAt,
    expiresAt,
    submittedAt: new Date(startedAt.getTime() + 6 * 60 * 1000),
    status: 'submitted',
    score: graded.score,
    totalMarks: graded.totalMarks,
    percentage: graded.percentage,
    passed: graded.passed,
    breakdown: graded.breakdown,
  });

  // Seed initial Security Audit Log records
  await AuditLog.insertMany([
    {
      course: course._id,
      material: material._id,
      quiz: publishedQuiz._id,
      user: instructor._id,
      eventType: 'quiz_generated',
      severity: 'info',
      title: `Quiz published: "${publishedQuiz.title}"`,
      detail: '6/6 questions passed schema, uniqueness, duplicate, and quote-grounding checks.',
    },
    {
      course: course._id,
      material: material._id,
      quiz: draftQuiz._id,
      user: instructor._id,
      eventType: 'low_grounding',
      severity: 'warning',
      title: 'Low-grounding AI question flagged for review',
      detail: `Quote match was ${flaggedCheck.groundingScore}% against chunk ${cPrompt.chunkId}. Auto-publish blocked.`,
      snippet: flaggedCandidate.prompt,
    },
    {
      course: course._id,
      user: instructor._id,
      eventType: 'file_rejected',
      severity: 'warning',
      title: 'Rejected spoofed upload: notes.pdf (HTML payload)',
      detail: 'Invalid PDF signature. File header does not match %PDF-.',
      snippet: 'Extension: .pdf, Detected header: <!DOC',
    },
  ]);

  console.log('[CiteDeck Seed] Done!');
  console.log(`  Instructor login : ${instructorEmail} / DemoPass123!`);
  console.log(`  Student login    : ${studentEmail} / DemoPass123!`);
  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error('[CiteDeck Seed] Failed:', err);
  process.exit(1);
});
