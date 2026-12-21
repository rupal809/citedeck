import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { BookOpen, ArrowUpRight, Loader2, Quote } from 'lucide-react';
import { api } from '../lib/api';
import { useTheme } from '../context/ThemeContext';
import { DifficultyBadge } from '../components/Badges';
import { MaterialViewerModal } from '../components/MaterialViewerModal';

export function StudentProgressPage() {
  const { chartColors } = useTheme();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewer, setViewer] = useState({ materialId: null, chunkId: null });

  useEffect(() => {
    api
      .myAttempts()
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-teal" />
        Loading your progress insights...
      </div>
    );
  }

  const insights = data?.insights;
  const attempts = data?.attempts || [];

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-mono uppercase tracking-widest text-teal">Performance Insights</p>
        <h1 className="mt-1 text-3xl sm:text-4xl font-bold text-ink">Your Learning Progress</h1>
        <p className="mt-1 text-sm text-muted">
          Track mastery across topics and difficulty levels, and jump directly back to the exact study chunk for any missed question.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-crimsonGuard/30 bg-crimsonGuard-soft p-4 text-sm text-crimsonGuard">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Quizzes Completed', value: insights?.attemptCount || 0 },
          { label: 'Average Score', value: `${insights?.averageScore || 0}%` },
          { label: 'Pass Rate', value: `${insights?.passRate || 0}%` },
        ].map((kpi) => (
          <div key={kpi.label} className="card-editorial p-5">
            <div className="text-xs font-medium text-muted">{kpi.label}</div>
            <div className="mt-1 font-serif text-3xl font-bold text-ink">{kpi.value}</div>
          </div>
        ))}
      </div>

      {insights?.attemptCount > 0 && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="card-editorial p-6 space-y-4">
            <h2 className="text-lg font-bold text-ink">Accuracy by Topic (%)</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={insights.byTopic}>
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
            <h2 className="text-lg font-bold text-ink">Accuracy by Difficulty (%)</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={insights.byDifficulty}>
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
      )}

      {/* Weak Spots Jump-Back */}
      {insights?.weakSpots?.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-2xl font-bold text-ink">Weak Spots to Revise</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {insights.weakSpots.map((spot, idx) => (
              <div key={idx} className="card-editorial p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-sand px-2 py-0.5 text-[11px] font-medium text-ink">
                    {spot.topic}
                  </span>
                  <DifficultyBadge difficulty={spot.difficulty} />
                </div>
                <p className="text-sm font-semibold text-ink">{spot.prompt}</p>
                <div className="flex gap-2 rounded-xl bg-paper p-3 border border-borderWarm text-xs italic text-muted">
                  <Quote className="h-3.5 w-3.5 shrink-0 text-teal mt-0.5" />
                  <span className="line-clamp-2">“{spot.quote}”</span>
                </div>
                {spot.materialId && (
                  <button
                    onClick={() => setViewer({ materialId: spot.materialId, chunkId: spot.chunkId })}
                    className="btn-secondary py-1.5 px-3 text-xs w-full"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-teal" /> Jump to {spot.chunkId} in {spot.materialName}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Attempt History */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-ink">Attempt History</h2>
        {attempts.length === 0 ? (
          <div className="card-editorial p-10 text-center text-sm text-muted">
            You haven’t attempted any quizzes yet. Head over to <Link to="/student" className="text-teal font-semibold hover:underline">Courses</Link> to get started.
          </div>
        ) : (
          <div className="card-editorial overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-borderWarm bg-paper text-[11px] font-mono uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-5 py-3">Quiz</th>
                    <th className="px-5 py-3">Course</th>
                    <th className="px-5 py-3">Score</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderWarm">
                  {attempts.map((a) => (
                    <tr key={a._id} className="hover:bg-paper/60">
                      <td className="px-5 py-3.5 font-semibold text-ink">{a.quiz?.title || 'Quiz'}</td>
                      <td className="px-5 py-3.5 text-muted">{a.course?.title || '—'}</td>
                      <td className="px-5 py-3.5 font-mono font-semibold text-ink">
                        {a.score}/{a.totalMarks} ({a.percentage}%)
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            a.status === 'expired'
                              ? 'bg-crimsonGuard-soft text-crimsonGuard'
                              : a.passed
                                ? 'bg-sageOk-soft text-sageOk'
                                : 'bg-amberFlag-soft text-amberFlag'
                          }`}
                        >
                          {a.status === 'expired' ? 'Expired' : a.passed ? 'Passed' : 'Needs Review'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {a.status !== 'in_progress' && (
                          <Link
                            to={`/student/attempts/${a._id}/result`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-teal hover:underline"
                          >
                            View Breakdown <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <MaterialViewerModal
        materialId={viewer.materialId}
        highlightChunkId={viewer.chunkId}
        onClose={() => setViewer({ materialId: null, chunkId: null })}
      />
    </div>
  );
}
