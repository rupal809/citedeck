import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Clock, ShieldCheck, Send, Loader2, AlertTriangle } from 'lucide-react';
import { api } from '../lib/api';
import { DifficultyBadge } from '../components/Badges';

function formatClock(totalSeconds) {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function QuizRunnerPage() {
  const { attemptId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [session, setSession] = useState(location.state?.session || null);
  const [answers, setAnswers] = useState({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(location.state?.session?.remainingSeconds ?? 600);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const submittedRef = useRef(false);

  useEffect(() => {
    if (!session) {
      setError('Attempt session not loaded. Please return to the course page and resume the quiz.');
    }
  }, [session]);

  const handleSubmit = async (auto = false) => {
    if (submittedRef.current || !session) return;
    if (!auto) {
      const unanswered = session.questions.length - Object.keys(answers).length;
      if (
        unanswered > 0 &&
        !confirm(`You have ${unanswered} unanswered question(s). Submit quiz now?`)
      ) {
        return;
      }
    }
    submittedRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const res = await api.submitAttempt(attemptId, answers);
      navigate(`/student/attempts/${res.attempt._id}/result`, { replace: true });
    } catch (err) {
      if (err.data?.attempt?._id) {
        navigate(`/student/attempts/${err.data.attempt._id}/result`, { replace: true });
      } else {
        submittedRef.current = false;
        setError(err.message);
        setSubmitting(false);
      }
    }
  };

  useEffect(() => {
    if (!session?.expiresAt) return;
    const tick = () => {
      const left = Math.max(0, Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0 && !submittedRef.current) {
        handleSubmit(true);
      }
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [session]);

  if (!session) {
    return (
      <div className="card-editorial p-10 text-center space-y-4">
        <AlertTriangle className="mx-auto h-8 w-8 text-amberFlag" />
        <p className="text-sm text-muted">{error}</p>
        <button onClick={() => navigate('/student')} className="btn-primary">
          Back to Courses
        </button>
      </div>
    );
  }

  const question = session.questions[currentIdx];
  const answeredCount = Object.keys(answers).length;
  const urgent = secondsLeft <= 60;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Top Exam Bar */}
      <div className="card-editorial sticky top-20 z-20 p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono text-muted uppercase tracking-wider">
            {session.quiz.courseTitle}
          </div>
          <h1 className="font-serif text-xl font-bold text-ink">{session.quiz.title}</h1>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 font-mono text-sm font-bold ${
              urgent
                ? 'border-crimsonGuard/40 bg-crimsonGuard-soft text-crimsonGuard animate-pulse'
                : 'border-teal/30 bg-teal-soft text-teal'
            }`}
          >
            <Clock className="h-4 w-4" />
            {formatClock(secondsLeft)}
          </div>
          <button onClick={() => handleSubmit(false)} disabled={submitting} className="btn-primary py-2 text-xs">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Submit ({answeredCount}/{session.questions.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-crimsonGuard/30 bg-crimsonGuard-soft p-3 text-sm text-crimsonGuard">
          {error}
        </div>
      )}

      {/* Question Card */}
      <div className="card-editorial p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs font-bold text-teal">
              Question {currentIdx + 1} of {session.questions.length}
            </span>
            <span className="rounded-md bg-sand px-2 py-0.5 text-[11px] font-medium text-muted">
              {question.topic}
            </span>
            <DifficultyBadge difficulty={question.difficulty} />
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-teal" /> Timed & Verified
          </span>
        </div>

        <h2 className="font-sans text-lg sm:text-xl font-bold text-ink leading-relaxed">
          {question.prompt}
        </h2>

        <div className="space-y-3">
          {question.options.map((opt, displayIdx) => {
            const selected = answers[question.id] === displayIdx;
            return (
              <button
                key={displayIdx}
                type="button"
                onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: displayIdx }))}
                className={`w-full text-left rounded-xl border p-4 transition flex items-start gap-3 ${
                  selected
                    ? 'border-teal bg-teal-soft text-ink ring-2 ring-teal/20 font-semibold'
                    : 'border-borderWarm bg-paper/60 text-ink/90 hover:bg-sand'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                    selected ? 'bg-teal' : 'bg-elevated border border-borderWarm text-muted'
                  }`}
                  style={selected ? { color: 'var(--c-on-teal)' } : undefined}
                >
                  {String.fromCharCode(65 + displayIdx)}
                </span>
                <span className="text-sm leading-relaxed">{opt}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borderWarm pt-5">
          <button
            type="button"
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            className="btn-secondary py-2 text-xs"
          >
            Previous
          </button>

          <div className="flex flex-wrap gap-1.5">
            {session.questions.map((qItem, idx) => {
              const isAnswered = answers[qItem.id] !== undefined;
              const isCurrent = idx === currentIdx;
              return (
                <button
                  key={qItem.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-8 w-8 rounded-lg font-mono text-xs font-semibold transition ${
                    isCurrent
                      ? 'bg-teal'
                      : isAnswered
                        ? 'bg-teal-soft text-teal border border-teal/30'
                        : 'bg-elevated text-muted hover:text-ink'
                  }`}
                  style={isCurrent ? { color: 'var(--c-on-teal)' } : undefined}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={currentIdx === session.questions.length - 1}
            onClick={() => setCurrentIdx((i) => Math.min(session.questions.length - 1, i + 1))}
            className="btn-primary py-2 text-xs"
          >
            Next Question
          </button>
        </div>
      </div>
    </div>
  );
}
