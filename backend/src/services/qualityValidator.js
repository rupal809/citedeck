import { z } from 'zod';

export const generatedQuestionSchema = z.object({
  prompt: z.string().trim().min(12, 'Question prompt is too short').max(700),
  options: z.array(z.string().trim().min(1).max(300)).length(4, 'Must provide exactly 4 options'),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(10, 'Explanation is too short').max(900),
  topic: z.string().trim().min(2).max(80),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  chunkId: z.string().trim().min(1),
  sourceQuote: z.string().trim().min(12).max(500),
});

const STOP_WORDS = new Set([
  'the', 'is', 'in', 'at', 'of', 'a', 'an', 'to', 'for', 'and', 'or', 'on', 'with',
  'by', 'from', 'as', 'that', 'this', 'are', 'be', 'it', 'its', 'which', 'what',
  'when', 'where', 'how', 'why', 'following', 'best', 'most', 'can', 'does', 'not',
  'into', 'their', 'they', 'have', 'has', 'had', 'were', 'was', 'about', 'using',
]);

export function normalizeText(str = '') {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeSignificant(str = '') {
  return normalizeText(str)
    .split(' ')
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

export function jaccardSimilarity(a = '', b = '') {
  const setA = new Set(tokenizeSignificant(a));
  const setB = new Set(tokenizeSignificant(b));
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Deterministic Citation-Grounding Verifier.
 * Checks whether the AI-provided sourceQuote genuinely exists inside the cited chunk.
 */
export function computeGroundingScore(quote = '', chunkText = '') {
  const normQuote = normalizeText(quote);
  const normChunk = normalizeText(chunkText);

  if (!normQuote || !normChunk) return 0;
  if (normChunk.includes(normQuote)) return 100;

  const quoteTokens = tokenizeSignificant(quote);
  if (quoteTokens.length === 0) return 0;

  const chunkTokenSet = new Set(tokenizeSignificant(chunkText));
  let matched = 0;
  for (const token of quoteTokens) {
    if (chunkTokenSet.has(token)) matched += 1;
  }

  return Math.round((matched / quoteTokens.length) * 100);
}

/**
 * Layer 3 AI Question Quality Validation Gate.
 * Runs 6 automated checks and computes a transparent 0-100 Quality Score.
 */
export function validateQuestionQuality(rawCandidate, chunkMap, existingPrompts = []) {
  const checks = [];
  const parsed = generatedQuestionSchema.safeParse(rawCandidate);

  if (!parsed.success) {
    checks.push({
      name: 'Schema integrity',
      passed: false,
      detail: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return {
      valid: false,
      question: null,
      groundingScore: 0,
      quality: { score: 0, status: 'fail', checks },
      reviewStatus: 'flagged',
    };
  }

  const q = parsed.data;
  checks.push({ name: 'Schema integrity', passed: true, detail: 'Valid structured format' });

  // 1. Unique options check
  const uniqueOptions = new Set(q.options.map((opt) => normalizeText(opt)));
  const optionsUnique = uniqueOptions.size === 4;
  checks.push({
    name: 'Unique answer options',
    passed: optionsUnique,
    detail: optionsUnique ? 'All 4 options are distinct' : 'Duplicate or blank options detected',
  });

  // 2. Source chunk exists + grounding quote verification
  const citedChunk = chunkMap.get(q.chunkId);
  const groundingScore = citedChunk ? computeGroundingScore(q.sourceQuote, citedChunk.text) : 0;
  const grounded = Boolean(citedChunk) && groundingScore >= 65;
  checks.push({
    name: 'Source citation grounding',
    passed: grounded,
    detail: !citedChunk
      ? `Cited chunk "${q.chunkId}" was not found in uploaded material`
      : `Quote match confidence: ${groundingScore}%`,
  });

  // 3. Duplicate / near-duplicate detection against batch & existing quiz questions
  let maxSimilarity = 0;
  for (const prev of existingPrompts) {
    const sim = jaccardSimilarity(q.prompt, prev);
    if (sim > maxSimilarity) maxSimilarity = sim;
  }
  const isUniquePrompt = maxSimilarity < 0.72;
  checks.push({
    name: 'Duplicate detection',
    passed: isUniquePrompt,
    detail: isUniquePrompt
      ? `Original prompt (max similarity ${Math.round(maxSimilarity * 100)}%)`
      : `Too similar (${Math.round(maxSimilarity * 100)}%) to an existing question`,
  });

  // 4. Clarity & ambiguity check
  const promptLower = q.prompt.toLowerCase();
  const hasAmbiguousOption = q.options.some((opt) =>
    /^(all|none) of the above$/i.test(opt.trim())
  );
  const clearPrompt = q.prompt.length >= 20 && !promptLower.includes('[redacted') && !hasAmbiguousOption;
  checks.push({
    name: 'Clarity & formatting',
    passed: clearPrompt,
    detail: hasAmbiguousOption
      ? 'Uses generic "All/None of the above" option — consider reviewing'
      : promptLower.includes('[redacted')
        ? 'References redacted suspicious text'
        : q.prompt.length < 20
          ? 'Prompt may be too brief'
          : 'Clear, self-contained question stem',
  });

  // 5. Explanation completeness check
  const goodExplanation = q.explanation.length >= 20;
  checks.push({
    name: 'Answer explanation',
    passed: goodExplanation,
    detail: goodExplanation ? 'Includes explanatory rationale' : 'Explanation is brief',
  });

  // Weighted quality score (0-100)
  let score = 0;
  if (parsed.success) score += 15;
  if (optionsUnique) score += 20;
  score += Math.round((groundingScore / 100) * 35);
  if (isUniquePrompt) score += 15;
  if (clearPrompt) score += 8;
  if (goodExplanation) score += 7;
  score = Math.max(0, Math.min(100, score));

  const status = !optionsUnique || !grounded ? 'fail' : score >= 82 && isUniquePrompt ? 'pass' : 'review';
  const reviewStatus = status === 'pass' ? 'pending' : 'flagged';

  return {
    valid: true,
    question: q,
    citedChunk: citedChunk || null,
    groundingScore,
    quality: { score, status, checks },
    reviewStatus,
  };
}
