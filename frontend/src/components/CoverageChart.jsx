import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { PlusCircle, Layers } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export function CoverageChart({ coverage, onFillTopic }) {
  const { chartColors } = useTheme();
  if (!coverage || coverage.totalTopics === 0) {
    return (
      <div className="card-editorial p-6 text-center text-sm text-muted">
        Upload a study document to see which topics are covered in your quizzes.
      </div>
    );
  }

  const chartData = coverage.topics.map((t) => ({
    name: t.topic.length > 22 ? `${t.topic.slice(0, 20)}…` : t.topic,
    fullName: t.topic,
    approved: t.approvedQuestions,
    pending: Math.max(0, t.totalQuestions - t.approvedQuestions),
    status: t.status,
  }));

  return (
    <div className="card-editorial p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-lavender">
            <Layers className="h-3.5 w-3.5" />
            Topic Coverage
          </div>
          <h3 className="mt-1 text-xl font-bold text-ink">
            {coverage.coveragePercentage}% Syllabus Covered
          </h3>
          <p className="text-xs text-muted mt-0.5">
            {coverage.coveredCount} covered · {coverage.partialCount} partial · {coverage.missingCount} missing
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-teal" /> Covered
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-amberFlag" /> Partial
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-crimsonGuard" /> Missing
          </span>
        </div>
      </div>

      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: chartColors.axis }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: chartColors.axis }} axisLine={false} tickLine={false} />
            <Tooltip
              cursor={{ fill: chartColors.cursor }}
              contentStyle={{
                backgroundColor: chartColors.tooltipBg,
                border: `1px solid ${chartColors.tooltipBorder}`,
                borderRadius: '12px',
                color: chartColors.tooltipText,
                fontSize: '12px',
              }}
              itemStyle={{ color: chartColors.tooltipText }}
              labelStyle={{ color: chartColors.tooltipLabel, marginBottom: 4 }}
              formatter={(value, name) => [value, name === 'approved' ? 'Approved' : 'In Review']}
              labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullName || ''}
            />
            <Bar dataKey="approved" stackId="a" radius={[6, 6, 0, 0]}>
              {chartData.map((entry, idx) => (
                <Cell
                  key={idx}
                  fill={
                    entry.status === 'covered'
                      ? chartColors.primary
                      : entry.status === 'partial'
                        ? chartColors.amber
                        : chartColors.rose
                  }
                />
              ))}
            </Bar>
            <Bar dataKey="pending" stackId="a" fill={chartColors.mutedBar} radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {coverage.topics.map((topic) => (
          <div
            key={topic.topic}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition hover:-translate-y-0.5 ${
              topic.status === 'covered'
                ? 'border-teal/25 bg-teal-soft'
                : topic.status === 'partial'
                  ? 'border-amberFlag/30 bg-amberFlag-soft'
                  : 'border-crimsonGuard/30 bg-crimsonGuard-soft'
            }`}
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-ink">{topic.topic}</div>
              <div className="text-[11px] font-mono text-muted">
                {topic.approvedQuestions} approved · E:{topic.difficultyBreakdown.easy} M:{topic.difficultyBreakdown.medium} H:{topic.difficultyBreakdown.hard}
              </div>
            </div>
            {onFillTopic && topic.status !== 'covered' && (
              <button
                onClick={() => onFillTopic(topic.topic)}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-elevated border border-borderWarm px-2.5 py-1 text-[11px] font-semibold text-teal transition hover:bg-teal hover:text-[#10201E]"
              >
                <PlusCircle className="h-3.5 w-3.5" /> Add Qs
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
