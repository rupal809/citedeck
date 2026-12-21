import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Info,
  FileX2,
  Clock,
  Loader2,
} from 'lucide-react';
import { api } from '../lib/api';

export function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState(null);
  const [severity, setSeverity] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .listAuditLogs(severity ? { severity } : {})
      .then((res) => {
        setLogs(res.logs || []);
        setSummary(res.summary || null);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [severity]);

  const severityStyles = {
    critical: {
      cls: 'border-crimsonGuard/30 bg-crimsonGuard-soft',
      badge: 'bg-crimsonGuard text-white dark:text-[#2B1212]',
      Icon: ShieldAlert,
    },
    warning: {
      cls: 'border-amberFlag/30 bg-amberFlag-soft',
      badge: 'bg-amberFlag text-white dark:text-[#2B1E0E]',
      Icon: AlertTriangle,
    },
    info: {
      cls: 'border-borderWarm bg-surface',
      badge: 'bg-teal text-white dark:text-[#10201E]',
      Icon: Info,
    },
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-wider uppercase text-lavender">Content Safety</p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-bold text-ink">Safety & Activity Log</h1>
          <p className="mt-1 text-sm text-muted">
            Review filtered document instructions, rejected uploads, flagged questions, and expired quiz submissions.
          </p>
        </div>

        <div className="flex gap-1.5 rounded-xl bg-sand p-1">
          {[
            { id: '', label: 'All Events' },
            { id: 'critical', label: 'Critical' },
            { id: 'warning', label: 'Warnings' },
            { id: 'info', label: 'Info' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSeverity(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                severity === tab.id ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'Injections Blocked', value: summary.injectionsBlocked, Icon: ShieldAlert, color: 'text-crimsonGuard' },
            { label: 'Hidden Chars Stripped', value: summary.hiddenCharsStripped, Icon: ShieldCheck, color: 'text-amberFlag' },
            { label: 'Low Grounding Flagged', value: summary.lowGroundingFlagged, Icon: AlertTriangle, color: 'text-amberFlag' },
            { label: 'Spoofed Files Rejected', value: summary.filesRejected, Icon: FileX2, color: 'text-crimsonGuard' },
            { label: 'Late Submits Blocked', value: summary.lateSubmitsBlocked, Icon: Clock, color: 'text-teal' },
          ].map(({ label, value, Icon, color }) => (
            <div key={label} className="card-editorial p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted">{label}</span>
                <Icon className={`h-4 w-4 ${color}`} />
              </div>
              <div className="font-serif text-3xl font-bold text-ink">{value}</div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-crimsonGuard/30 bg-crimsonGuard-soft p-4 text-sm text-crimsonGuard">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-14 text-muted gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-teal" />
          Loading audit trail...
        </div>
      ) : logs.length === 0 ? (
        <div className="card-editorial p-12 text-center text-sm text-muted">
          No audit events matching this filter yet.
        </div>
      ) : (
        <div className="space-y-3">
          {logs.map((log) => {
            const st = severityStyles[log.severity] || severityStyles.info;
            const Icon = st.Icon;
            return (
              <div key={log._id} className={`rounded-2xl border p-5 space-y-2.5 ${st.cls}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${st.badge}`}>
                      <Icon className="h-3 w-3" /> {log.severity}
                    </span>
                    <span className="rounded-md bg-paper/90 border border-borderWarm px-2 py-0.5 font-mono text-[10px] text-muted">
                      {log.eventType}
                    </span>
                    {log.course?.title && (
                      <span className="text-xs text-muted">· {log.course.title}</span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-muted">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-bold text-ink">{log.title}</h3>
                  {log.detail && <p className="mt-1 text-sm text-muted leading-relaxed">{log.detail}</p>}
                </div>

                {log.snippet && (
                  <pre className="overflow-x-auto rounded-xl bg-paper border border-borderWarm px-3.5 py-2.5 font-mono text-[11px] text-ink/90">
                    {log.snippet}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
