import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, FileText, ClipboardCheck, CheckCircle2, ArrowUpRight, Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import { CourseCover } from '../components/CourseCover';

export function StudentDashboard() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  const loadCourses = async () => {
    setLoading(true);
    try {
      const res = await api.listCourses();
      setCourses(res.courses || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourses();
  }, []);

  const handleEnroll = async (courseId) => {
    setBusyId(courseId);
    setError('');
    try {
      await api.enrollCourse(courseId);
      await loadCourses();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-mono uppercase tracking-widest text-teal">Student Portal</p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink">Explore Courses</h1>
        <p className="mt-1 text-sm text-muted">
          Enroll in courses, read your study notes, and practice with timed quizzes and instant feedback.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-crimsonGuard/30 bg-crimsonGuard-soft p-4 text-sm text-crimsonGuard">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-muted gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-teal" />
          Loading published courses...
        </div>
      ) : courses.length === 0 ? (
        <div className="card-editorial p-12 text-center space-y-3">
          <BookOpen className="mx-auto h-10 w-10 text-muted/60" />
          <h3 className="text-lg font-bold text-ink">No published courses yet</h3>
          <p className="text-sm text-muted">Check back once an instructor publishes a course.</p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {courses.map((course) => (
            <div key={course._id} className="card-interactive group overflow-hidden flex flex-col justify-between">
              <CourseCover course={course} className="h-40">
                {course.isEnrolled && (
                  <div className="absolute top-3 right-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-surface/95 border border-sageOk/40 px-2.5 py-0.5 text-[11px] font-semibold text-sageOk shadow-sm backdrop-blur-md">
                      <CheckCircle2 className="h-3 w-3" /> Enrolled
                    </span>
                  </div>
                )}
              </CourseCover>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="inline-block rounded-full bg-sand px-2.5 py-0.5 text-[10px] font-mono text-muted">
                    {course.category || 'General'}
                  </span>
                  <h2 className="text-xl font-bold text-ink">{course.title}</h2>
                  <p className="text-xs text-muted">
                    By <strong className="text-ink">{course.instructor?.name || 'Instructor'}</strong>
                  </p>
                  <p className="text-sm text-muted leading-relaxed line-clamp-2">{course.description}</p>
                </div>

                <div className="flex items-center justify-between border-t border-borderWarm pt-3.5">
                  <div className="flex items-center gap-4 text-xs font-mono text-muted">
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" /> {course.stats?.materials || 0} materials
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ClipboardCheck className="h-3.5 w-3.5" /> {course.stats?.quizzes || 0} quizzes
                    </span>
                  </div>

                  {course.isEnrolled ? (
                    <Link to={`/student/courses/${course._id}`} className="btn-primary py-2 text-xs">
                      Open Course <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : (
                    <button
                      onClick={() => handleEnroll(course._id)}
                      disabled={busyId === course._id}
                      className="btn-secondary py-2 text-xs border-teal/40 text-teal hover:bg-teal"
                    >
                      {busyId === course._id ? 'Enrolling...' : 'Enroll Now'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
