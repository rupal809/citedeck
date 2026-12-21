import { normalizeText } from './qualityValidator.js';

/**
 * Computes Topic Coverage Analysis by comparing topics extracted from uploaded materials
 * against questions currently created/approved in the course.
 */
export function buildTopicCoverage(materials = [], questions = []) {
  const topicStats = new Map();

  for (const mat of materials) {
    for (const t of mat.topics || []) {
      const key = normalizeText(t.name);
      if (!topicStats.has(key)) {
        topicStats.set(key, {
          topic: t.name,
          materialChunks: 0,
          totalQuestions: 0,
          approvedQuestions: 0,
          flaggedQuestions: 0,
          difficultyBreakdown: { easy: 0, medium: 0, hard: 0 },
          status: 'missing',
        });
      }
      topicStats.get(key).materialChunks += (t.chunkIds || []).length;
    }
  }

  for (const q of questions) {
    const label = q.topic || 'General';
    const key = normalizeText(label);
    if (!topicStats.has(key)) {
      topicStats.set(key, {
        topic: label,
        materialChunks: 0,
        totalQuestions: 0,
        approvedQuestions: 0,
        flaggedQuestions: 0,
        difficultyBreakdown: { easy: 0, medium: 0, hard: 0 },
        status: 'covered',
      });
    }
    const stat = topicStats.get(key);
    stat.totalQuestions += 1;
    if (q.reviewStatus === 'approved') stat.approvedQuestions += 1;
    if (q.reviewStatus === 'flagged') stat.flaggedQuestions += 1;
    if (q.difficulty && stat.difficultyBreakdown[q.difficulty] !== undefined) {
      stat.difficultyBreakdown[q.difficulty] += 1;
    }
  }

  const topics = Array.from(topicStats.values()).map((t) => {
    let status = 'missing';
    if (t.approvedQuestions >= 2) status = 'covered';
    else if (t.totalQuestions >= 1) status = 'partial';
    return { ...t, status };
  });

  const totalTopics = topics.length;
  const coveredCount = topics.filter((t) => t.status === 'covered').length;
  const partialCount = topics.filter((t) => t.status === 'partial').length;
  const missingCount = topics.filter((t) => t.status === 'missing').length;
  const coveragePercentage =
    totalTopics === 0 ? 0 : Math.round(((coveredCount + partialCount * 0.5) / totalTopics) * 100);

  return {
    totalTopics,
    coveredCount,
    partialCount,
    missingCount,
    coveragePercentage,
    topics,
  };
}

/**
 * Computes Student & Instructor Performance Insights from graded attempts.
 */
export function buildPerformanceInsights(attempts = []) {
  const submitted = attempts.filter((a) => a.status === 'submitted' || a.status === 'expired');

  const topicMap = new Map();
  const difficultyMap = new Map([
    ['easy', { difficulty: 'easy', attempted: 0, correct: 0 }],
    ['medium', { difficulty: 'medium', attempted: 0, correct: 0 }],
    ['hard', { difficulty: 'hard', attempted: 0, correct: 0 }],
  ]);
  const questionMissMap = new Map();
  const weakSpots = [];

  let totalScore = 0;
  let passedCount = 0;

  for (const att of submitted) {
    totalScore += att.percentage || 0;
    if (att.passed) passedCount += 1;

    for (const item of att.breakdown || []) {
      const topic = item.topic || 'General';
      if (!topicMap.has(topic)) {
        topicMap.set(topic, { topic, attempted: 0, correct: 0 });
      }
      const tEntry = topicMap.get(topic);
      tEntry.attempted += 1;
      if (item.isCorrect) tEntry.correct += 1;

      const diff = item.difficulty || 'medium';
      const dEntry = difficultyMap.get(diff);
      if (dEntry) {
        dEntry.attempted += 1;
        if (item.isCorrect) dEntry.correct += 1;
      }

      if (!item.isCorrect) {
        const qKey = item.questionId?.toString() || item.prompt;
        if (!questionMissMap.has(qKey)) {
          questionMissMap.set(qKey, {
            prompt: item.prompt,
            topic,
            difficulty: diff,
            misses: 0,
            attempts: 0,
          });
        }
        const m = questionMissMap.get(qKey);
        m.misses += 1;

        if (item.citation?.quote && weakSpots.length < 12) {
          weakSpots.push({
            topic,
            difficulty: diff,
            prompt: item.prompt,
            materialId: item.citation.materialId,
            materialName: item.citation.materialName,
            chunkId: item.citation.chunkId,
            pageOrSection: item.citation.pageOrSection,
            quote: item.citation.quote,
          });
        }
      }

      const qKeyAll = item.questionId?.toString() || item.prompt;
      if (questionMissMap.has(qKeyAll)) {
        questionMissMap.get(qKeyAll).attempts += 1;
      }
    }
  }

  const byTopic = Array.from(topicMap.values()).map((t) => ({
    ...t,
    accuracy: t.attempted === 0 ? 0 : Math.round((t.correct / t.attempted) * 100),
  }));

  const byDifficulty = Array.from(difficultyMap.values()).map((d) => ({
    ...d,
    accuracy: d.attempted === 0 ? 0 : Math.round((d.correct / d.attempted) * 100),
  }));

  const mostMissed = Array.from(questionMissMap.values())
    .sort((a, b) => b.misses - a.misses)
    .slice(0, 5);

  return {
    attemptCount: submitted.length,
    averageScore: submitted.length === 0 ? 0 : Math.round(totalScore / submitted.length),
    passRate: submitted.length === 0 ? 0 : Math.round((passedCount / submitted.length) * 100),
    byTopic,
    byDifficulty,
    mostMissed,
    weakSpots,
  };
}
