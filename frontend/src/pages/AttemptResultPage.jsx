import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle, Quote, BookOpen, Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import { DifficultyBadge } from '../components/Badges';
import { MaterialViewerModal } from '../components/MaterialViewerModal';

export function AttemptResultPage() {
  const { attemptId } = useParams();
  const [attempt, setAttempt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewer, setViewer] = useState({ materialId: null, chunkId: null });

  useEffect(() => {
    api
      .getAttempt(attemptId)
      .then((res) => setAttempt(res.attempt))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [attemptId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-teal" />
        Loading graded breakdown...
      </div>
    );
  }

  if (!attempt) {
    return <div className="card-editorial p-8 text-center text-sm text-crimsonGuard">{error || 'Result not found.'}</div>;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <Link
        to="/student/progress"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Progress & Insights
      </Link>

      {/* Score Hero */}
      <div className={`card-editorial p-8 text-center space-y-3 border-2 ${attempt.passed ? 'border-sageOk/30' : 'border-amberFlag/30'}`}>
        <div
          className={`mx-auto inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-mono font-bold uppercase ${
            attempt.status === 'expired'
              ? 'bg-crimsonGuard-soft text-crimsonGuard'
              : attempt.passed
                ? 'bg-sageOk-soft text-sageOk'
                : 'bg-amberFlag-soft text-amberFlag'
          }`}
        >
          {attempt.status === 'expired'
            ? 'Timer Expired'
            : attempt.passed
              ? 'Passed Assessment'
              : 'Needs Revision'}
        </div>
        <h1 className="text-3xl font-bold text-ink">{attempt.quiz?.title || 'Quiz Result'}</h1>
        <div className="font-serif text-6xl font-bold text-teal">
          {attempt.percentage}%
        </div>
        <p className="text-sm font-mono text-muted">
          Score: {attempt.score} / {attempt.totalMarks} correct
        </p>
      </div>

      {/* Per-Question Cited Breakdown */}
      <div className="space-y-4">
        <h2 className="text-2xl font-bold text-ink">Source-Backed Answer Breakdown</h2>
        {(attempt.breakdown || []).map((item, idx) => (
          <div key={idx} className="card-editorial p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-muted">Q{idx + 1}</span>
                <span className="rounded-md bg-sand px-2 py-0.5 text-[11px] font-medium text-ink">
                  {item.topic}
                </span>
                <DifficultyBadge difficulty={item.difficulty} />
              </div>
              {item.isCorrect ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-sageOk-soft px-2.5 py-0.5 text-xs font-semibold text-sageOk">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-crimsonGuard-soft px-2.5 py-0.5 text-xs font-semibold text-crimsonGuard">
                  <XCircle className="h-3.5 w-3.5" /> Incorrect
                </span>
              )}
            </div>

            <h3 className="font-sans text-base font-bold text-ink">{item.prompt}</h3>

            <div className="grid gap-2 sm:grid-cols-2 text-sm">
              {item.options.map((opt, oIdx) => {
                const isCorrect = oIdx === item.correctIndex;
                const isPicked = oIdx === item.selectedIndex;
                return (
                  <div
                    key={oIdx}
                    className={`rounded-xl border px-3.5 py-2.5 ${
                      isCorrect
                        ? 'border-sageOk/40 bg-sageOk-soft/60 text-sageOk font-semibold'
                        : isPicked && !isCorrect
                          ? 'border-crimsonGuard/40 bg-crimsonGuard-soft/60 text-crimsonGuard'
                          : 'border-borderWarm bg-paper/40 text-muted'
                    }`}
                  >
                    <span className="font-mono text-xs mr-2">{String.fromCharCode(65 + oIdx)}.</span>
                    {opt}
                  </div>
                );
              })}
            </div>

            {item.explanation && (
              <p className="text-xs text-muted leading-relaxed">
                <strong className="text-ink">Explanation:</strong> {item.explanation}
              </p>
            )}

            {item.citation?.quote && (
              <div className="rounded-xl border border-borderWarm bg-elevated/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex gap-2 min-w-0">
                  <Quote className="h-4 w-4 shrink-0 text-teal mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-muted">
                      {item.citation.materialName} · {item.citation.pageOrSection} · {item.citation.chunkId}
                    </div>
                    <p className="text-xs italic text-ink/90 mt-0.5">“{item.citation.quote}”</p>
                  </div>
                </div>
                {item.citation.materialId && (
                  <button
                    onClick={() =>
                      setViewer({ materialId: item.citation.materialId, chunkId: item.citation.chunkId })
                    }
                    className="shrink-0 btn-secondary py-1.5 px-3 text-[11px]"
                  >
                    <BookOpen className="h-3.5 w-3.5" /> Revise Source Chunk
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <MaterialViewerModal
        materialId={viewer.materialId}
        highlightChunkId={viewer.chunkId}
        onClose={() => setViewer({ materialId: null, chunkId: null })}
      />
    </div>
  );
}
