import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ArrowLeft,
  Upload,
  FileText,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  Eye,
  Trash2,
  Globe,
  Loader2,
  ClipboardCheck,
  Download,
  TrendingUp,
} from 'lucide-react';
import { api } from '../lib/api';
import { useTheme } from '../context/ThemeContext';
import { CoverageChart } from '../components/CoverageChart';
import { DifficultyMixPicker } from '../components/DifficultyMixPicker';
import { MaterialViewerModal } from '../components/MaterialViewerModal';
import { CourseCover } from '../components/CourseCover';
import { ImagePlus } from 'lucide-react';

export function CourseStudio() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { chartColors } = useTheme();
  const fileInputRef = useRef(null);
  const coverInputRef = useRef(null);
  const [uploadingCover, setUploadingCover] = useState(false);

  const [tab, setTab] = useState('materials');
  const [data, setData] = useState(null);
  const [insightsData, setInsightsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [viewMaterial, setViewMaterial] = useState(null);

  const [quizForm, setQuizForm] = useState({
    title: '',
    description: '',
    materialId: '',
    questionCount: 6,
    durationMinutes: 10,
    passingScore: 60,
    difficultyMix: { easy: 40, medium: 40, hard: 20 },
    targetTopics: [],
  });

  const load = async () => {
    setLoading(true);
    try {
      const [courseRes, insightRes] = await Promise.all([
        api.getCourse(courseId),
        api.getCourseInsights(courseId),
      ]);
      setData(courseRes);
      setInsightsData(insightRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [courseId]);

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setError('');
    try {
      await api.uploadCourseCover(courseId, file);
      setNotice({ type: 'ok', text: `Cover image "${file.name}" updated.` });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingCover(false);
      if (coverInputRef.current) coverInputRef.current.value = '';
    }
  };

  const handleRemoveCover = async () => {
    try {
      await api.deleteCourseCover(courseId);
      setNotice({ type: 'info', text: 'Custom cover removed. Using default pastel artwork.' });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleTogglePublish = async () => {
    if (!data?.course) return;
    setError('');
    try {
      await api.updateCourse(courseId, { isPublished: !data.course.isPublished });
      await load();
      setNotice({
        type: 'info',
        text: data.course.isPublished
          ? 'Course moved back to Draft.'
          : 'Course published! Students can now browse and enroll.',
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    setNotice(null);
    try {
      const res = await api.uploadMaterial(courseId, file);
      if (res.securitySummary?.injectionCount > 0) {
        setNotice({
          type: 'critical',
          text: `Shield activated! Neutralized ${res.securitySummary.injectionCount} prompt-injection directive(s) across ${res.securitySummary.flaggedChunks} chunk(s) in "${file.name}". Logged to Security Audit.`,
        });
      } else if (res.securitySummary?.hiddenCharsRemoved > 0) {
        setNotice({
          type: 'warning',
          text: `Stripped ${res.securitySummary.hiddenCharsRemoved} hidden zero-width Unicode character(s) from "${file.name}".`,
        });
      } else {
        setNotice({
          type: 'ok',
          text: `Uploaded & indexed "${file.name}" (${res.securitySummary?.totalChunks || 0} clean chunks).`,
        });
      }
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteMaterial = async (id) => {
    if (!confirm('Remove this study material?')) return;
    try {
      await api.deleteMaterial(id);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleGenerateQuiz = async (e) => {
    e.preventDefault();
    setGenerating(true);
    setError('');
    setNotice(null);
    try {
      const res = await api.generateQuiz(courseId, {
        ...quizForm,
        materialId: quizForm.materialId || undefined,
      });
      navigate(`/instructor/quizzes/${res.quiz._id}`, {
        state: { warning: res.warning, justGenerated: true },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const toggleTopic = (topicName) => {
    setQuizForm((prev) => ({
      ...prev,
      targetTopics: prev.targetTopics.includes(topicName)
        ? prev.targetTopics.filter((t) => t !== topicName)
        : [...prev.targetTopics, topicName],
    }));
  };

  const handleFillTopicFromCoverage = (topicName) => {
    setQuizForm((prev) => ({
      ...prev,
      title: prev.title || `Focused Check: ${topicName}`,
      targetTopics: [topicName],
      questionCount: 3,
    }));
    setTab('generate');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-teal" />
        Opening course studio...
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

  const { course, materials, quizzes, coverage } = data;
  const allTopics = coverage?.topics?.map((t) => t.topic) || [];

  return (
    <div className="space-y-7">
      <div className="space-y-4">
        <Link to="/instructor" className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to My Courses
        </Link>

        <div className="card-editorial overflow-hidden">
          <CourseCover course={course} className="h-44 sm:h-52">
            <div className="absolute bottom-3 right-3 flex items-center gap-2">
              <input
                ref={coverInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleCoverUpload}
              />
              <button
                type="button"
                disabled={uploadingCover}
                onClick={() => coverInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-surface/90 border border-borderWarm px-3 py-1.5 text-xs font-semibold text-ink shadow-sm backdrop-blur-md transition hover:border-teal/50"
              >
                <ImagePlus className="h-3.5 w-3.5 text-teal" />
                {uploadingCover ? 'Uploading...' : course.coverImageKey ? 'Change Cover' : 'Upload Cover'}
              </button>
              {course.coverImageKey && (
                <button
                  type="button"
                  onClick={handleRemoveCover}
                  className="inline-flex items-center gap-1 rounded-xl bg-surface/90 border border-borderWarm px-2.5 py-1.5 text-xs font-semibold text-crimsonGuard backdrop-blur-md transition hover:bg-crimsonGuard-soft"
                >
                  Remove
                </button>
              )}
            </div>
          </CourseCover>

          <div className="p-6 flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-sand px-2.5 py-0.5 text-[11px] font-mono text-muted">
                  {course.category}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    course.isPublished ? 'bg-sageOk-soft text-sageOk' : 'bg-amberFlag-soft text-amberFlag'
                  }`}
                >
                  {course.isPublished ? 'Published' : 'Draft'}
                </span>
                <span className="text-xs font-mono text-muted">· {course.studentCount || 0} student(s)</span>
              </div>
              <h1 className="mt-2 text-3xl sm:text-4xl font-bold text-ink">{course.title}</h1>
              <p className="mt-1.5 text-sm text-muted leading-relaxed">{course.description}</p>
            </div>

            <button onClick={handleTogglePublish} className={course.isPublished ? 'btn-secondary' : 'btn-primary'}>
              <Globe className="h-4 w-4" />
              {course.isPublished ? 'Unpublish Course' : 'Publish Course'}
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-borderWarm pb-2">
        {[
          { id: 'materials', label: 'Materials & Quizzes', Icon: FileText },
          { id: 'generate', label: 'Topic Coverage & Generate AI Quiz', Icon: Sparkles },
          { id: 'insights', label: 'Performance Insights', Icon: TrendingUp },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 ${
              tab === id ? 'bg-teal shadow-sm' : 'text-muted hover:bg-elevated hover:text-ink'
            }`}
            style={tab === id ? { color: 'var(--c-on-teal)' } : undefined}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-crimsonGuard/30 bg-crimsonGuard-soft p-4 text-sm text-crimsonGuard">
          {error}
        </div>
      )}

      {notice && (
        <div
          className={`rounded-xl border p-4 text-sm flex items-start gap-2.5 ${
            notice.type === 'critical'
              ? 'border-crimsonGuard/40 bg-crimsonGuard-soft text-crimsonGuard'
              : notice.type === 'warning'
                ? 'border-amberFlag/40 bg-amberFlag-soft text-amberFlag'
                : notice.type === 'ok'
                  ? 'border-sageOk/30 bg-sageOk-soft text-sageOk'
                  : 'border-teal/30 bg-teal-soft text-teal'
          }`}
        >
          {notice.type === 'critical' ? (
            <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
          ) : (
            <ShieldCheck className="h-5 w-5 shrink-0 mt-0.5" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* TAB 1: Materials & Quizzes */}
      {tab === 'materials' && (
        <div className="grid gap-7 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-ink">Study Materials</h2>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.doc"
                  className="hidden"
                  onChange={handleFileUpload}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="btn-primary py-2 text-xs"
                >
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  {uploading ? 'Scanning & Indexing...' : 'Upload PDF / DOCX / DOC'}
                </button>
              </div>
            </div>

            {materials.length === 0 ? (
              <div className="card-editorial border-dashed p-10 text-center space-y-2">
                <Upload className="mx-auto h-8 w-8 text-muted/60" />
                <p className="text-sm font-semibold text-ink">No study materials uploaded</p>
                <p className="text-xs text-muted">
                  Uploaded files are scanned, organized into topics, and ready for quiz creation automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {materials.map((mat) => (
                  <div key={mat._id} className="card-editorial p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate font-sans text-sm font-bold text-ink">{mat.originalName}</h3>
                          {mat.securitySummary?.status === 'sanitized' ? (
                            <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-crimsonGuard-soft px-2 py-0.5 text-[10px] font-mono font-semibold text-crimsonGuard">
                              <ShieldAlert className="h-3 w-3" /> Sanitized ({mat.securitySummary.injectionCount})
                            </span>
                          ) : (
                            <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-sageOk-soft px-2 py-0.5 text-[10px] font-mono font-semibold text-sageOk">
                              <ShieldCheck className="h-3 w-3" /> Clean
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-mono text-muted mt-0.5">
                          {mat.extension?.toUpperCase()} · {mat.securitySummary?.totalChunks || 0} chunks · {mat.wordCount} words · SHA256:{' '}
                          {mat.sha256?.slice(0, 8)}…
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteMaterial(mat._id)}
                        className="btn-ghost p-1.5 text-muted hover:text-crimsonGuard"
                        title="Delete material"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(mat.topics || []).map((t) => (
                        <span key={t.name} className="rounded-md bg-sand px-2 py-0.5 text-[10px] font-medium text-muted">
                          {t.name}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center justify-end gap-2 border-t border-borderWarm pt-2.5">
                      <button onClick={() => setViewMaterial(mat._id)} className="btn-secondary py-1.5 px-3 text-xs">
                        <Eye className="h-3.5 w-3.5" /> Inspect Chunks
                      </button>
                      <a href={api.materialDownloadUrl(mat._id)} className="btn-ghost py-1.5 px-3 text-xs text-teal">
                        <Download className="h-3.5 w-3.5" /> Download
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-ink">Quizzes</h2>
              <button onClick={() => setTab('generate')} className="btn-secondary py-2 text-xs">
                <Sparkles className="h-3.5 w-3.5 text-teal" /> Generate AI Quiz
              </button>
            </div>

            {quizzes.length === 0 ? (
              <div className="card-editorial p-10 text-center text-sm text-muted">
                Generate your first grounded quiz from uploaded materials.
              </div>
            ) : (
              <div className="space-y-3">
                {quizzes.map((qz) => (
                  <Link
                    key={qz._id}
                    to={`/instructor/quizzes/${qz._id}`}
                    className="card-editorial group block p-5 transition hover:border-teal/40 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-sans text-base font-bold text-ink group-hover:text-teal transition">
                          {qz.title}
                        </h3>
                        <p className="text-[11px] font-mono text-muted mt-0.5">
                          {qz.durationMinutes} min · Pass {qz.passingScore}% · Mode: {qz.generationMode}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          qz.isPublished ? 'bg-sageOk-soft text-sageOk' : 'bg-amberFlag-soft text-amberFlag'
                        }`}
                      >
                        {qz.isPublished ? 'Published' : 'Draft Review'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                      <span className="inline-flex items-center gap-1 text-teal font-semibold">
                        <ClipboardCheck className="h-3.5 w-3.5" /> {qz.questionStats?.approved || 0} approved
                      </span>
                      <span className="text-muted">{qz.questionStats?.pending || 0} pending</span>
                      {(qz.questionStats?.flagged || 0) > 0 && (
                        <span className="rounded-full bg-crimsonGuard-soft px-2 py-0.5 text-crimsonGuard font-semibold">
                          {qz.questionStats.flagged} flagged
                        </span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Topic Coverage & AI Quiz Generator */}
      {tab === 'generate' && (
        <div className="space-y-7">
          <CoverageChart coverage={coverage} onFillTopic={handleFillTopicFromCoverage} />

          <div className="card-editorial p-6 sm:p-7 space-y-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-teal">
                <Sparkles className="h-3.5 w-3.5" />
                Grounded Quiz Authoring
              </div>
              <h2 className="mt-1 text-2xl font-bold text-ink">Generate New AI Quiz</h2>
              <p className="text-xs text-muted mt-0.5">
                Choose your topics and difficulty balance — every generated question is checked against your notes before publishing.
              </p>
            </div>

            <form onSubmit={handleGenerateQuiz} className="space-y-5">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Quiz Title</label>
                  <input
                    required
                    minLength={3}
                    placeholder="e.g., Midterm Check — Security & Indexing"
                    value={quizForm.title}
                    onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
                    className="input-editorial"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Source Material</label>
                  <select
                    value={quizForm.materialId}
                    onChange={(e) => setQuizForm({ ...quizForm, materialId: e.target.value })}
                    className="input-editorial"
                  >
                    <option value="">All Uploaded Course Materials ({materials.length})</option>
                    {materials.map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.originalName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Questions Count</label>
                  <input
                    type="number"
                    min={1}
                    max={15}
                    value={quizForm.questionCount}
                    onChange={(e) => setQuizForm({ ...quizForm, questionCount: Number(e.target.value) })}
                    className="input-editorial"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Timer (Minutes)</label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={quizForm.durationMinutes}
                    onChange={(e) => setQuizForm({ ...quizForm, durationMinutes: Number(e.target.value) })}
                    className="input-editorial"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink">Passing Score (%)</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={quizForm.passingScore}
                    onChange={(e) => setQuizForm({ ...quizForm, passingScore: Number(e.target.value) })}
                    className="input-editorial"
                  />
                </div>
              </div>

              <DifficultyMixPicker
                value={quizForm.difficultyMix}
                onChange={(mix) => setQuizForm({ ...quizForm, difficultyMix: mix })}
              />

              {allTopics.length > 0 && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-ink">
                    Target Topics{' '}
                    <span className="font-normal text-muted">(leave empty for balanced coverage across all topics)</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {allTopics.map((topic) => {
                      const active = quizForm.targetTopics.includes(topic);
                      return (
                        <button
                          key={topic}
                          type="button"
                          onClick={() => toggleTopic(topic)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                            active
                              ? 'border-teal bg-teal'
                              : 'border-borderWarm bg-elevated text-muted hover:text-ink'
                          }`}
                          style={active ? { color: 'var(--c-on-teal)' } : undefined}
                        >
                          {topic}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={generating || materials.length === 0}
                  className="btn-primary px-6"
                >
                  {generating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating & Verifying Grounding...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Generate Verified Quiz Draft
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: Performance Insights */}
      {tab === 'insights' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: 'Graded Attempts', value: insightsData?.insights?.attemptCount || 0 },
              { label: 'Average Score', value: `${insightsData?.insights?.averageScore || 0}%` },
              { label: 'Pass Rate', value: `${insightsData?.insights?.passRate || 0}%` },
            ].map((kpi) => (
              <div key={kpi.label} className="card-editorial p-5">
                <div className="text-xs font-medium text-muted">{kpi.label}</div>
                <div className="mt-1 font-serif text-3xl font-bold text-ink">{kpi.value}</div>
              </div>
            ))}
          </div>

          {insightsData?.insights?.attemptCount === 0 ? (
            <div className="card-editorial p-12 text-center text-sm text-muted">
              No student attempts submitted yet. Once students finish a quiz, topic and difficulty accuracy charts will appear here.
            </div>
          ) : (
            <>
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="card-editorial p-6 space-y-4">
                  <h3 className="text-lg font-bold text-ink">Accuracy by Topic (%)</h3>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={insightsData.insights.byTopic}>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                        <XAxis
                          dataKey="topic"
                          tick={{ fontSize: 10, fill: chartColors.axis }}
                          tickFormatter={(v) => (v.length > 14 ? `${v.slice(0, 12)}…` : v)}
                        />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: chartColors.axis }} />
                        <Tooltip
                          cursor={{ fill: chartColors.cursor }}
                          contentStyle={{ backgroundColor: chartColors.tooltipBg, border: `1px solid ${chartColors.tooltipBorder}`, borderRadius: '12px', color: chartColors.tooltipText }}
                        />
                        <Bar dataKey="accuracy" fill={chartColors.primary} radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="card-editorial p-6 space-y-4">
                  <h3 className="text-lg font-bold text-ink">Accuracy by Difficulty (%)</h3>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={insightsData.insights.byDifficulty}>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                        <XAxis dataKey="difficulty" tick={{ fontSize: 11, fill: chartColors.axis }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: chartColors.axis }} />
                        <Tooltip
                          cursor={{ fill: chartColors.cursor }}
                          contentStyle={{ backgroundColor: chartColors.tooltipBg, border: `1px solid ${chartColors.tooltipBorder}`, borderRadius: '12px', color: chartColors.tooltipText }}
                        />
                        <Bar dataKey="accuracy" fill={chartColors.amber} radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {insightsData.insights.mostMissed?.length > 0 && (
                <div className="card-editorial p-6 space-y-4">
                  <h3 className="text-lg font-bold text-ink">Most Missed Questions</h3>
                  <div className="space-y-3">
                    {insightsData.insights.mostMissed.map((item, idx) => (
                      <div key={idx} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borderWarm bg-paper/70 p-4">
                        <div className="min-w-0 max-w-2xl">
                          <div className="text-sm font-semibold text-ink">{item.prompt}</div>
                          <div className="text-[11px] font-mono text-muted mt-0.5">
                            {item.topic} · {item.difficulty}
                          </div>
                        </div>
                        <span className="rounded-full bg-crimsonGuard-soft px-3 py-1 font-mono text-xs font-semibold text-crimsonGuard">
                          Missed {item.misses}x
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <MaterialViewerModal materialId={viewMaterial} onClose={() => setViewMaterial(null)} />
    </div>
  );
}
