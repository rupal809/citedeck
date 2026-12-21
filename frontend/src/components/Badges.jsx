import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, ShieldAlert, Clock } from 'lucide-react';

export function DifficultyBadge({ difficulty = 'medium' }) {
  const styles = {
    easy: 'bg-sageOk-soft text-sageOk border-sageOk/30',
    medium: 'bg-amberFlag-soft text-amberFlag border-amberFlag/30',
    hard: 'bg-crimsonGuard-soft text-crimsonGuard border-crimsonGuard/30',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${
        styles[difficulty] || styles.medium
      }`}
    >
      {difficulty}
    </span>
  );
}

export function QualityBadge({ score = 0, status = 'review' }) {
  const map = {
    pass: { cls: 'bg-sageOk-soft text-sageOk border-sageOk/30', Icon: CheckCircle2, label: 'Verified' },
    review: { cls: 'bg-amberFlag-soft text-amberFlag border-amberFlag/30', Icon: AlertTriangle, label: 'Review' },
    fail: { cls: 'bg-crimsonGuard-soft text-crimsonGuard border-crimsonGuard/30', Icon: XCircle, label: 'Low Score' },
  };
  const cfg = map[status] || map.review;
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-mono font-medium ${cfg.cls}`}
    >
      <Icon className="h-3 w-3" />
      {score}% · {cfg.label}
    </span>
  );
}

export function ReviewStatusBadge({ status = 'pending' }) {
  const map = {
    approved: { cls: 'bg-teal-soft text-teal border-teal/30', Icon: CheckCircle2, label: 'Approved' },
    flagged: { cls: 'bg-crimsonGuard-soft text-crimsonGuard border-crimsonGuard/30', Icon: ShieldAlert, label: 'Flagged' },
    pending: { cls: 'bg-elevated text-muted border-borderWarm', Icon: Clock, label: 'Pending' },
  };
  const cfg = map[status] || map.pending;
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cfg.cls}`}
    >
      <Icon className="h-3 w-3" />
      {cfg.label}
    </span>
  );
}

export function GroundingBar({ score = 0 }) {
  const barColor =
    score >= 85 ? 'bg-sageOk' : score >= 65 ? 'bg-amberFlag' : 'bg-crimsonGuard';
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-paper">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${Math.max(4, Math.min(100, score))}%` }}
        />
      </div>
      <span className="font-mono text-[11px] font-semibold text-ink">{score}%</span>
    </div>
  );
}
