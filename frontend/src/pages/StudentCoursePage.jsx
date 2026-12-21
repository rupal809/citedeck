import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  FileText,
  Download,
  Eye,
  Clock,
  Play,
  Lock,
  CheckCircle2,
  Loader2,
  Award,
} from 'lucide-react';
import { api } from '../lib/api';
import { MaterialViewerModal } from '../components/MaterialViewerModal';
import { CourseCover } from '../components/CourseCover';

export function StudentCoursePage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [startingId, setStartingId] = useState(null);
  const [viewMaterial, setViewMaterial] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getCourse(courseId);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [courseId]);

  const handleEnroll = async () => {
    try {
      await api.enrollCourse(courseId);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleStartQuiz = async (quizId) => {
    setStartingId(quizId);
    setError('');
    try {
      const session = await api.startAttempt(quizId);
      navigate(`/student/attempts/${session.attemptId}/run`, { state: { session } });
    } catch (err) {
      setError(err.message);
      setStartingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-teal" />
        Loading course workspace...
      </div>
    );
  }

  if (!data?.course) {
    return (
      <div className="card-editorial p-8 text-center text-sm text-crimsonGuard">
        {error || 'Course not found.'}
      </div>
    );
  }

  const { course, materials, quizzes, myAttempts = [] } = data;

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Link to="/student" className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Courses
        </Link>
        <div className="card-editorial overflow-hidden">
          <CourseCover course={course} className="h-44 sm:h-52" />
          <div className="p-6 flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <span className="rounded-full bg-sand px-2.5 py-0.5 text-[11px] font-mono text-muted">
                {course.category}
              </span>
              <h1 className="mt-2 text-3xl sm:text-4xl font-bold text-ink">{course.title}</h1>
              <p className="mt-2 text-sm text-muted leading-relaxed">{course.description}</p>
            </div>
            {!course.isEnrolled && (
              <button onClick={handleEnroll} className="btn-primary">
                Enroll to Unlock
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-crimsonGuard/30 bg-crimsonGuard-soft p-4 text-sm text-crimsonGuard">
          {error}
        </div>
      )}

      {/* Study Materials */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-ink">Study Materials</h2>
        {materials.length === 0 ? (
          <div className="card-editorial p-8 text-center text-sm text-muted">
            No study materials uploaded yet.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {materials.map((mat) => (
              <div key={mat._id} className="card-interactive p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-soft text-teal">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate font-sans text-sm font-bold text-ink">{mat.originalName}</h3>
                    <p className="text-[11px] font-mono text-muted mt-0.5">
                      {mat.extension?.toUpperCase()} · {mat.wordCount} words · {mat.topics?.length || 0} topics
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(mat.topics || []).slice(0, 4).map((t) => (
                        <span key={t.name} className="rounded-md bg-sand px-2 py-0.5 text-[10px] font-medium text-muted">
                          {t.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-borderWarm pt-3">
                  {mat.locked ? (
                    <span className="inline-flex items-center gap-1 text-xs text-muted">
                      <Lock className="h-3.5 w-3.5" /> Enroll to access
                    </span>
                  ) : (
                    <>
                      <button
                        onClick={() => setViewMaterial(mat._id)}
                        className="btn-secondary py-1.5 px-3 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" /> Read Chunks
                      </button>
                      <a
                        href={api.materialDownloadUrl(mat._id)}
                        className="btn-ghost py-1.5 px-3 text-xs text-teal"
                      >
                        <Download className="h-3.5 w-3.5" /> Download
                      </a>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Published Quizzes */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-ink">Timed Assessments</h2>
        {quizzes.length === 0 ? (
          <div className="card-editorial p-8 text-center text-sm text-muted">
            No quizzes have been published for this course yet.
          </div>
        ) : (
          <div className="space-y-4">
            {quizzes.map((quiz) => {
              const pastAttempts = myAttempts.filter((a) => a.quiz === quiz._id && a.status !== 'in_progress');
              const best = pastAttempts.reduce((acc, a) => Math.max(acc, a.percentage || 0), 0);

              return (
                <div
                  key={quiz._id}
                  className="card-editorial p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <h3 className="text-lg font-bold text-ink">{quiz.title}</h3>
                    {quiz.description && <p className="text-sm text-muted">{quiz.description}</p>}
                    <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-muted pt-1">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> {quiz.durationMinutes} min timer
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" /> {quiz.questionStats?.approved || 0} questions
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Award className="h-3.5 w-3.5" /> Pass: {quiz.passingScore}%
                      </span>
                      {pastAttempts.length > 0 && (
                        <span className="rounded-full bg-teal-soft px-2 py-0.5 text-teal font-semibold">
                          Best: {best}% ({pastAttempts.length} attempt{pastAttempts.length > 1 ? 's' : ''})
                        </span>
                      )}
                    </div>
                  </div>

                  {course.isEnrolled ? (
                    <div className="flex items-center gap-2 shrink-0">
                      {pastAttempts[0] && (
                        <Link
                          to={`/student/attempts/${pastAttempts[0]._id}/result`}
                          className="btn-secondary py-2 text-xs"
                        >
                          Last Result
                        </Link>
                      )}
                      <button
                        onClick={() => handleStartQuiz(quiz._id)}
                        disabled={startingId === quiz._id}
                        className="btn-primary py-2.5 text-xs"
                      >
                        <Play className="h-3.5 w-3.5" />
                        {startingId === quiz._id ? 'Starting...' : 'Start Timed Quiz'}
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-muted">
                      <Lock className="h-3.5 w-3.5" /> Enroll required
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <MaterialViewerModal materialId={viewMaterial} onClose={() => setViewMaterial(null)} />
    </div>
  );
}
