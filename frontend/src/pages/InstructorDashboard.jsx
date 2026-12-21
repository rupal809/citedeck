import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  BookOpen,
  Users,
  FileText,
  ClipboardCheck,
  ShieldAlert,
  ArrowUpRight,
  X,
  Loader2,
  ImagePlus,
} from 'lucide-react';
import { api } from '../lib/api';
import { CourseCover } from '../components/CourseCover';

export function InstructorDashboard() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Computer Science',
  });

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

  const handlePickCover = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  };

  const resetModal = () => {
    setForm({ title: '', description: '', category: 'Computer Science' });
    setCoverFile(null);
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setCoverPreview(null);
    setShowCreate(false);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      const created = await api.createCourse(form);
      if (coverFile && created?.course?._id) {
        await api.uploadCourseCover(created.course._id, coverFile).catch((err) => {
          setError(`Course created, but cover upload failed: ${err.message}`);
        });
      }
      resetModal();
      await loadCourses();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const totalStudents = courses.reduce((s, c) => s + (c.stats?.students || 0), 0);
  const totalMaterials = courses.reduce((s, c) => s + (c.stats?.materials || 0), 0);
  const totalQuizzes = courses.reduce((s, c) => s + (c.stats?.quizzes || 0), 0);
  const sanitizedDocs = courses.reduce((s, c) => s + (c.stats?.sanitizedMaterials || 0), 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-teal">Instructor Studio</p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-bold text-ink">Courses & Assessments</h1>
          <p className="mt-1 text-sm text-muted">
            Manage study materials, build quizzes grounded in your notes, and review flagged items.
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> New Course
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Active Courses', value: courses.length, Icon: BookOpen, tone: 'bg-teal-soft text-teal' },
          { label: 'Enrolled Students', value: totalStudents, Icon: Users, tone: 'bg-sand text-ink' },
          { label: 'Indexed Materials', value: totalMaterials, Icon: FileText, tone: 'bg-sageOk-soft text-sageOk' },
          { label: 'Flagged Uploads', value: sanitizedDocs, Icon: ShieldAlert, tone: sanitizedDocs > 0 ? 'bg-crimsonGuard-soft text-crimsonGuard' : 'bg-elevated text-muted' },
        ].map(({ label, value, Icon, tone }) => (
          <div key={label} className="card-editorial p-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-muted">{label}</div>
              <div className="mt-1 font-serif text-3xl font-bold text-ink">{value}</div>
            </div>
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-crimsonGuard/30 bg-crimsonGuard-soft px-4 py-3 text-sm text-crimsonGuard">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-muted gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-teal" />
          Loading your courses...
        </div>
      ) : courses.length === 0 ? (
        <div className="card-editorial p-12 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-soft text-teal">
            <BookOpen className="h-6 w-6" />
          </div>
          <h3 className="text-xl font-bold text-ink">Create your first course</h3>
          <p className="mx-auto max-w-md text-sm text-muted">
            Once created, upload a PDF, DOCX, or DOC study module to extract topics and generate citation-verified quizzes.
          </p>
          <button onClick={() => setShowCreate(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> Create Course
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {courses.map((course) => (
            <Link
              key={course._id}
              to={`/instructor/courses/${course._id}`}
              className="card-interactive group overflow-hidden flex flex-col justify-between"
            >
              <CourseCover course={course} className="h-40">
                <div className="absolute top-3 right-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-md shadow-sm ${
                      course.isPublished
                        ? 'bg-sageOk-soft/95 text-sageOk border border-sageOk/30'
                        : 'bg-amberFlag-soft/95 text-amberFlag border border-amberFlag/30'
                    }`}
                  >
                    {course.isPublished ? 'Published' : 'Draft'}
                  </span>
                </div>
              </CourseCover>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="inline-block rounded-full bg-sand px-2.5 py-0.5 text-[10px] font-mono text-muted">
                    {course.category || 'General'}
                  </span>
                  <h2 className="text-xl font-bold text-ink group-hover:text-teal transition">
                    {course.title}
                  </h2>
                  <p className="text-sm text-muted line-clamp-2 leading-relaxed">
                    {course.description}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-borderWarm pt-3.5 text-xs text-muted">
                  <div className="flex items-center gap-4 font-mono">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" /> {course.stats?.students || 0}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" /> {course.stats?.materials || 0}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ClipboardCheck className="h-3.5 w-3.5" /> {course.stats?.quizzes || 0}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-semibold text-teal">
                    Open Studio <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Quick hint banner */}
      <div className="rounded-2xl border border-lavender/25 bg-lavender-soft p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-ink">
        <span>
          <strong>{totalQuizzes}</strong> quiz{totalQuizzes === 1 ? '' : 'zes'} across your courses. Review flagged uploads or blocked content anytime.
        </span>
        <Link to="/instructor/audit" className="font-semibold text-lavender hover:underline">
          Open Safety Log →
        </Link>
      </div>

      {/* Create Course Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="card-editorial w-full max-w-lg p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-ink">New Course</h3>
              <button onClick={() => setShowCreate(false)} className="btn-ghost p-2">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Course Title</label>
                <input
                  required
                  minLength={3}
                  placeholder="e.g., Operating Systems & Concurrency"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="input-editorial"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Category</label>
                <input
                  placeholder="Computer Science"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="input-editorial"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Description</label>
                <textarea
                  required
                  minLength={10}
                  rows={3}
                  placeholder="Brief overview of what students will learn and be assessed on..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="input-editorial resize-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">
                  Cover Image <span className="font-normal text-muted">(optional · JPG, PNG, WebP)</span>
                </label>
                <label className="group flex cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-borderWarm bg-paper/70 hover:border-teal/50 transition h-28">
                  <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" className="hidden" onChange={handlePickCover} />
                  {coverPreview ? (
                    <img src={coverPreview} alt="Cover preview" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-xs text-muted group-hover:text-teal transition">
                      <ImagePlus className="h-5 w-5" />
                      <span>Click to upload a course cover (max 3 MB)</span>
                    </div>
                  )}
                </label>
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={resetModal} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="btn-primary">
                  {creating ? 'Creating...' : 'Create Draft Course'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
