import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ShieldAlert,
  Pencil,
  Trash2,
  Quote,
  Globe,
  CheckCheck,
  AlertTriangle,
  Sparkles,
  Loader2,
  ChevronDown,
  ChevronUp,
  Save,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { DifficultyBadge, GroundingBar, QualityBadge, ReviewStatusBadge } from '../components/Badges';
import { MaterialViewerModal } from '../components/MaterialViewerModal';

export function QuizReviewPage() {
  const { quizId } = useParams();
  const location = useLocation();
  const [quiz, setQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(location.state?.warning || '');
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [expandedChecks, setExpandedChecks] = useState({});
  const [viewer, setViewer] = useState({ materialId: null, chunkId: null });
  const [publishing, setPublishing] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getQuiz(quizId);
      setQuiz(res.quiz);
      setQuestions(res.questions || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [quizId]);

  const startEdit = (q) => {
    setEditingId(q._id);
    setEditDraft({
      prompt: q.prompt,
      options: [...q.options],
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      topic: q.topic,
      difficulty: q.difficulty,
    });
  };

  const saveEdit = async (questionId) => {
    setError('');
    try {
      const res = await api.updateQuestion(questionId, editDraft);
      setQuestions((prev) => prev.map((q) => (q._id === questionId ? res.question : q)));
      setEditingId(null);
      setEditDraft(null);
    } catch (err) {
      setError(err.message);
    }
  };

  const setStatus = async (questionId, reviewStatus) => {
    setError('');
    try {
      const res = await api.updateQuestion(questionId, { reviewStatus });
      setQuestions((prev) => prev.map((q) => (q._id === questionId ? res.question : q)));
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteQ = async (questionId) => {
    if (!confirm('Delete this question from the quiz?')) return;
    try {
      await api.deleteQuestion(questionId);
      setQuestions((prev) => prev.filter((q) => q._id !== questionId));
    } catch (err) {
      setError(err.message);
    }
  };

  const approveAllPassing = async () => {
    try {
      const res = await api.approvePassingQuestions(quizId);
      setNotice(`Approved ${res.approvedCount} quality-verified question(s).`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    setError('');
    try {
      await api.publishQuiz(quizId);
      setNotice('Quiz published! Enrolled students can now attempt it.');
      await load();
    } catch (err) {
      if (err.data?.unreviewedFlagged) {
        const proceed = confirm(
          `${err.data.unreviewedFlagged} flagged question(s) are still unreviewed. Publish anyway? (Flagged questions stay HIDDEN from students — only Approved questions are shown.)`
        );
        if (proceed) {
          try {
            await api.publishQuiz(quizId, true);
            setNotice('Quiz published with only approved questions visible to students.');
            await load();
          } catch (e2) {
            setError(e2.message);
          }
        }
      } else {
        setError(err.message);
      }
    } finally {
      setPublishing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-teal" />
        Loading quiz review queue...
      </div>
    );
  }

  if (!quiz) {
    return <div className="card-editorial p-8 text-center text-sm text-crimsonGuard">{error || 'Quiz not found.'}</div>;
  }

  const approvedCount = questions.filter((q) => q.reviewStatus === 'approved').length;
  const flaggedCount = questions.filter((q) => q.reviewStatus === 'flagged').length;
  const avgQuality =
    questions.length === 0
      ? 0
      : Math.round(questions.reduce((s, q) => s + (q.quality?.score || 0), 0) / questions.length);

  return (
    <div className="space-y-7">
      <div className="space-y-3">
        <Link
          to={`/instructor/courses/${quiz.course._id || quiz.course}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to {quiz.course?.title || 'Course Studio'}
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  quiz.isPublished ? 'bg-sageOk-soft text-sageOk' : 'bg-amberFlag-soft text-amberFlag'
                }`}
              >
                {quiz.isPublished ? 'Published to Students' : 'Draft Review Queue'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2.5 py-0.5 font-mono text-[11px] text-muted">
                <Sparkles className="h-3 w-3 text-teal" /> Mode: {quiz.generationMode}
              </span>
            </div>
            <h1 className="text-3xl font-bold text-ink">{quiz.title}</h1>
            <p className="text-xs font-mono text-muted">
              {quiz.durationMinutes} min timer · Pass {quiz.passingScore}% · Avg Quality Score: {avgQuality}/100 · {approvedCount} approved · {flaggedCount} flagged
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button onClick={approveAllPassing} className="btn-secondary text-xs py-2">
              <CheckCheck className="h-4 w-4 text-teal" /> Approve All Passing
            </button>
            <button onClick={handlePublish} disabled={publishing} className="btn-primary text-xs py-2">
              <Globe className="h-4 w-4" /> {quiz.isPublished ? 'Re-Publish Updates' : 'Publish Quiz'}
            </button>
          </div>
        </div>
      </div>

      {notice && (
        <div className="flex items-start gap-2 rounded-xl border border-amberFlag/30 bg-amberFlag-soft p-4 text-xs text-amberFlag">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-crimsonGuard/30 bg-crimsonGuard-soft p-4 text-sm text-crimsonGuard">
          {error}
        </div>
      )}

      <div className="space-y-5">
        {questions.map((q, idx) => {
          const isEditing = editingId === q._id;
          const showChecks = Boolean(expandedChecks[q._id]);

          return (
            <div
              key={q._id}
              className={`card-editorial p-6 space-y-4 ${
                q.reviewStatus === 'flagged' ? 'border-crimsonGuard/40' : ''
              }`}
            >
              {/* Header badges */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-muted">Q{idx + 1}</span>
                  <span className="rounded-md bg-sand px-2 py-0.5 text-[11px] font-medium text-ink">
                    {q.topic}
                  </span>
                  <DifficultyBadge difficulty={q.difficulty} />
                  <QualityBadge score={q.quality?.score || 0} status={q.quality?.status || 'review'} />
                  <ReviewStatusBadge status={q.reviewStatus} />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-muted">Grounding</span>
                  <GroundingBar score={q.citation?.groundingScore || 0} />
                </div>
              </div>

              {isEditing ? (
                <div className="space-y-3 rounded-xl border border-teal/30 bg-paper p-4">
                  <textarea
                    rows={2}
                    value={editDraft.prompt}
                    onChange={(e) => setEditDraft({ ...editDraft, prompt: e.target.value })}
                    className="input-editorial"
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    {editDraft.options.map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-${q._id}`}
                          checked={editDraft.correctIndex === oIdx}
                          onChange={() => setEditDraft({ ...editDraft, correctIndex: oIdx })}
                          className="accent-teal"
                        />
                        <input
                          value={opt}
                          onChange={(e) => {
                            const nextOpts = [...editDraft.options];
                            nextOpts[oIdx] = e.target.value;
                            setEditDraft({ ...editDraft, options: nextOpts });
                          }}
                          className="input-editorial py-1.5 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      value={editDraft.topic}
                      onChange={(e) => setEditDraft({ ...editDraft, topic: e.target.value })}
                      placeholder="Topic"
                      className="input-editorial py-1.5 text-xs"
                    />
                    <select
                      value={editDraft.difficulty}
                      onChange={(e) => setEditDraft({ ...editDraft, difficulty: e.target.value })}
                      className="input-editorial py-1.5 text-xs"
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={editDraft.explanation}
                    onChange={(e) => setEditDraft({ ...editDraft, explanation: e.target.value })}
                    placeholder="Explanation"
                    className="input-editorial text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setEditingId(null)} className="btn-secondary py-1.5 px-3 text-xs">
                      <X className="h-3.5 w-3.5" /> Cancel
                    </button>
                    <button onClick={() => saveEdit(q._id)} className="btn-primary py-1.5 px-3 text-xs">
                      <Save className="h-3.5 w-3.5" /> Save & Re-Validate
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <h3 className="font-sans text-base font-bold text-ink leading-snug">{q.prompt}</h3>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, oIdx) => {
                      const isCorrect = oIdx === q.correctIndex;
                      return (
                        <div
                          key={oIdx}
                          className={`rounded-xl border px-3.5 py-2.5 text-sm flex items-center gap-2.5 ${
                            isCorrect
                              ? 'border-sageOk/40 bg-sageOk-soft/60 text-sageOk font-semibold'
                              : 'border-borderWarm bg-paper/50 text-ink/85'
                          }`}
                        >
                          <span className="font-mono text-xs opacity-70">{String.fromCharCode(65 + oIdx)}.</span>
                          <span>{opt}</span>
                        </div>
                      );
                    })}
                  </div>

                  {q.explanation && (
                    <p className="text-xs text-muted leading-relaxed">
                      <strong className="text-ink">Explanation:</strong> {q.explanation}
                    </p>
                  )}
                </>
              )}

              {/* Source citation proof box */}
              <div className="rounded-xl border border-borderWarm bg-elevated/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex gap-2.5 min-w-0">
                  <Quote className="h-4 w-4 shrink-0 text-teal mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-muted">
                      {q.citation?.materialName || 'Source'} · {q.citation?.pageOrSection} ·{' '}
                      <span className="text-ink font-semibold">{q.citation?.chunkId}</span>
                    </div>
                    <p className="mt-0.5 text-xs italic text-ink/90">“{q.citation?.quote}”</p>
                  </div>
                </div>
                {q.material && q.citation?.chunkId && (
                  <button
                    onClick={() => setViewer({ materialId: q.material, chunkId: q.citation.chunkId })}
                    className="shrink-0 btn-secondary py-1.5 px-3 text-[11px]"
                  >
                    Verify in Source
                  </button>
                )}
              </div>

              {/* Expandable 6-check Quality Gate breakdown */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borderWarm pt-3">
                <button
                  onClick={() => setExpandedChecks((prev) => ({ ...prev, [q._id]: !prev[q._id] }))}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink"
                >
                  {showChecks ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  Quality Validation Checks ({(q.quality?.checks || []).filter((c) => c.passed).length}/
                  {(q.quality?.checks || []).length} passed)
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={() => startEdit(q)} className="btn-ghost py-1.5 px-2.5 text-xs">
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  {q.reviewStatus !== 'approved' && (
                      <button
                        onClick={() => setStatus(q._id, 'approved')}
                        className="btn-secondary py-1.5 px-3 text-xs border-teal/40 text-teal hover:bg-teal hover:text-[#10201E]"
                      >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </button>
                  )}
                  {q.reviewStatus !== 'flagged' && (
                    <button
                      onClick={() => setStatus(q._id, 'flagged')}
                      className="btn-ghost py-1.5 px-2.5 text-xs text-amberFlag"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" /> Flag
                    </button>
                  )}
                  <button
                    onClick={() => deleteQ(q._id)}
                    className="btn-ghost py-1.5 px-2 text-xs text-crimsonGuard"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {showChecks && (
                <div className="grid gap-2 sm:grid-cols-2 rounded-xl bg-paper p-3.5 border border-borderWarm">
                  {(q.quality?.checks || []).map((c, cIdx) => (
                    <div key={cIdx} className="flex items-start gap-2 text-xs">
                      <span className={c.passed ? 'text-sageOk font-bold' : 'text-crimsonGuard font-bold'}>
                        {c.passed ? '✓' : '✗'}
                      </span>
                      <div>
                        <span className="font-semibold text-ink">{c.name}:</span>{' '}
                        <span className="text-muted">{c.detail}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <MaterialViewerModal
        materialId={viewer.materialId}
        highlightChunkId={viewer.chunkId}
        onClose={() => setViewer({ materialId: null, chunkId: null })}
      />
    </div>
  );
}
