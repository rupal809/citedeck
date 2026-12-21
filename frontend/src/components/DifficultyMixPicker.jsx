import React from 'react';

const PRESETS = [
  { id: 'foundation', label: 'Foundation', mix: { easy: 60, medium: 30, hard: 10 } },
  { id: 'balanced', label: 'Balanced', mix: { easy: 40, medium: 40, hard: 20 } },
  { id: 'rigor', label: 'Exam Rigor', mix: { easy: 20, medium: 40, hard: 40 } },
];

export function DifficultyMixPicker({ value, onChange }) {
  const total = (value.easy || 0) + (value.medium || 0) + (value.hard || 0) || 1;
  const pct = {
    easy: Math.round(((value.easy || 0) / total) * 100),
    medium: Math.round(((value.medium || 0) / total) * 100),
    hard: Math.round(((value.hard || 0) / total) * 100),
  };

  return (
    <div className="space-y-3 rounded-xl border border-borderWarm bg-paper/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink">Difficulty Balance</span>
        <div className="flex gap-1.5">
          {PRESETS.map((preset) => {
            const active =
              value.easy === preset.mix.easy &&
              value.medium === preset.mix.medium &&
              value.hard === preset.mix.hard;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange(preset.mix)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all duration-200 ${
                  active
                    ? 'bg-teal'
                    : 'bg-elevated border border-borderWarm text-muted hover:text-ink'
                }`}
                style={active ? { color: 'var(--c-on-teal)' } : undefined}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Soft pastel stacked bar */}
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface">
        <div className="bg-sageOk transition-all duration-300" style={{ width: `${pct.easy}%` }} />
        <div className="bg-amberFlag transition-all duration-300" style={{ width: `${pct.medium}%` }} />
        <div className="bg-crimsonGuard transition-all duration-300" style={{ width: `${pct.hard}%` }} />
      </div>

      <div className="grid grid-cols-3 gap-3 text-xs">
        {[
          { key: 'easy', label: 'Easy', color: 'text-sageOk' },
          { key: 'medium', label: 'Medium', color: 'text-amberFlag' },
          { key: 'hard', label: 'Hard', color: 'text-crimsonGuard' },
        ].map((item) => (
          <label key={item.key} className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className={`font-medium ${item.color}`}>{item.label}</span>
              <span className="font-mono font-semibold text-ink">{pct[item.key]}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="10"
              value={value[item.key]}
              onChange={(e) => onChange({ ...value, [item.key]: Number(e.target.value) })}
              className="w-full accent-[#8AD8C7] cursor-pointer"
            />
          </label>
        ))}
      </div>
    </div>
  );
}
