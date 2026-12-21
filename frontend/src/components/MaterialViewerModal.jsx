import React, { useEffect, useState } from 'react';
import { X, FileText, ShieldAlert, ShieldCheck, Loader2 } from 'lucide-react';
import { api } from '../lib/api';

export function MaterialViewerModal({ materialId, highlightChunkId = null, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!materialId) return;
    let active = true;
    setLoading(true);
    setError('');
    api
      .getMaterialChunks(materialId)
      .then((res) => {
        if (active) setData(res.material);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [materialId]);

  useEffect(() => {
    if (!highlightChunkId || !data) return;
    const el = document.getElementById(`chunk-${highlightChunkId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [highlightChunkId, data]);

  if (!materialId) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="card-editorial flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-borderWarm px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-soft text-teal">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-lg font-bold text-ink">
                {data?.originalName || 'Study Notes'}
              </h3>
              {data && (
                <p className="text-xs text-muted">
                  {data.chunks?.length || 0} sections · {data.wordCount} words ·{' '}
                  {data.securitySummary?.status === 'sanitized'
                    ? `${data.securitySummary.injectionCount} suspicious line(s) removed`
                    : 'All clean'}
                </p>
              )}
            </div>
          </div>
          <button onClick={onClose} className="btn-ghost p-2">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {loading && (
            <div className="flex items-center justify-center py-12 text-muted gap-2">
              <Loader2 className="h-5 w-5 animate-spin text-teal" />
              Loading sections...
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-crimsonGuard/35 bg-crimsonGuard-soft p-4 text-sm text-crimsonGuard">
              {error}
            </div>
          )}

          {data?.chunks?.map((chunk) => {
            const isHighlighted = highlightChunkId && chunk.chunkId === highlightChunkId;
            return (
              <div
                key={chunk.chunkId}
                id={`chunk-${chunk.chunkId}`}
                className={`rounded-xl border p-4 transition ${
                  isHighlighted
                    ? 'border-teal/60 bg-teal-soft ring-2 ring-teal/20'
                    : chunk.sanitized
                      ? 'border-amberFlag/40 bg-amberFlag-soft/50'
                      : 'border-borderWarm bg-paper/70'
                }`}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-elevated border border-borderWarm px-2 py-0.5 font-mono text-[11px] font-semibold text-lavender">
                      {chunk.chunkId}
                    </span>
                    <span className="text-xs font-semibold text-teal">{chunk.topic}</span>
                    <span className="text-[11px] text-muted">· {chunk.pageOrSection}</span>
                  </div>
                  {chunk.sanitized ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-crimsonGuard-soft px-2 py-0.5 text-[10px] font-semibold text-crimsonGuard">
                      <ShieldAlert className="h-3 w-3" /> Filtered
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sageOk-soft px-2 py-0.5 text-[10px] font-semibold text-sageOk">
                      <ShieldCheck className="h-3 w-3" /> Clean
                    </span>
                  )}
                </div>
                <p className="text-sm leading-relaxed text-ink/90 whitespace-pre-wrap">{chunk.text}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
