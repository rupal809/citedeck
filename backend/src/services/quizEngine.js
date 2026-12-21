import crypto from 'crypto';

/**
 * Deterministic PRNG (Mulberry32) seeded from a SHA-256 digest.
 * Ensures question and option shuffles stay reproducible per attempt across browser refreshes.
 */
function createSeededRandom(seedInput) {
  const hash = crypto.createHash('sha256').update(String(seedInput)).digest();
  let state = hash.readUInt32LE(0);

  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle(items, seedInput) {
  const copy = [...items];
  const rand = createSeededRandom(seedInput);

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildAttemptOrder(questionIds, seed = crypto.randomBytes(16).toString('hex')) {
  const stringIds = questionIds.map((id) => id.toString());
  const questionOrder = seededShuffle(stringIds, `${seed}:questions`);

  const optionOrders = {};
  for (const qId of stringIds) {
    optionOrders[qId] = seededShuffle([0, 1, 2, 3], `${seed}:options:${qId}`);
  }

  return { seed, questionOrder, optionOrders };
}

/**
 * Never exposes correctIndex, explanation, quality internals, or answer hints to the student.
 */
export function sanitizeQuestionForStudent(question, optionOrder = [0, 1, 2, 3]) {
  return {
    id: question._id.toString(),
    prompt: question.prompt,
    topic: question.topic,
    difficulty: question.difficulty,
    options: optionOrder.map((canonicalIdx) => question.options[canonicalIdx]),
  };
}

/**
 * Server-side grading & expiry validation.
 * submittedAnswers maps questionId -> DISPLAY option index (0-3) chosen by the student.
 */
export function gradeAttempt({
  questionOrder,
  optionOrdersMap,
  questionsById,
  submittedAnswers = {},
  expiresAt,
  passingScore = 60,
  now = new Date(),
  graceSeconds = 5,
}) {
  const deadlineWithGrace = new Date(new Date(expiresAt).getTime() + graceSeconds * 1000);
  const isExpired = now > deadlineWithGrace;

  let score = 0;
  const totalMarks = questionOrder.length;
  const canonicalAnswers = {};
  const breakdown = [];

  for (const rawId of questionOrder) {
    const qId = rawId.toString();
    const question = questionsById.get(qId);
    if (!question) continue;

    const order =
      optionOrdersMap instanceof Map
        ? optionOrdersMap.get(qId) || [0, 1, 2, 3]
        : optionOrdersMap?.[qId] || [0, 1, 2, 3];

    const displayChoice = submittedAnswers[qId];
    let selectedCanonical = null;

    if (
      typeof displayChoice === 'number' &&
      Number.isInteger(displayChoice) &&
      displayChoice >= 0 &&
      displayChoice <= 3
    ) {
      selectedCanonical = order[displayChoice];
      canonicalAnswers[qId] = selectedCanonical;
    }

    const isCorrect = selectedCanonical !== null && selectedCanonical === question.correctIndex;
    if (isCorrect) score += 1;

    breakdown.push({
      questionId: question._id,
      prompt: question.prompt,
      topic: question.topic,
      difficulty: question.difficulty,
      options: question.options,
      selectedIndex: selectedCanonical,
      correctIndex: question.correctIndex,
      isCorrect,
      explanation: question.explanation,
      citation: {
        materialId: question.material || null,
        materialName: question.citation?.materialName || '',
        chunkId: question.citation?.chunkId || '',
        pageOrSection: question.citation?.pageOrSection || '',
        quote: question.citation?.quote || '',
      },
    });
  }

  const percentage = totalMarks === 0 ? 0 : Math.round((score / totalMarks) * 100);
  const passed = percentage >= passingScore;

  return {
    isExpired,
    score,
    totalMarks,
    percentage,
    passed,
    canonicalAnswers,
    breakdown,
  };
}
