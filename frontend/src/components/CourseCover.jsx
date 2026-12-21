import React, { useState } from 'react';
import { BookOpen, Code2, ShieldCheck, Database, Cpu, Sparkles } from 'lucide-react';
import { api } from '../lib/api';

const PALETTES = [
  {
    gradient:
      'bg-gradient-to-br from-[#D7F0EA] via-[#E8E4FA] to-[#FCE9D8] dark:from-[#1F3A3A] dark:via-[#2B2746] dark:to-[#3A2F2A]',
    Icon: ShieldCheck,
  },
  {
    gradient:
      'bg-gradient-to-br from-[#E5E0FA] via-[#F7E3EE] to-[#DDEEFB] dark:from-[#2A2444] dark:via-[#3A2638] dark:to-[#1F3142]',
    Icon: Code2,
  },
  {
    gradient:
      'bg-gradient-to-br from-[#FCECD8] via-[#FBE3E3] to-[#E6F2E8] dark:from-[#3B2E22] dark:via-[#3A2628] dark:to-[#1F3329]',
    Icon: Database,
  },
  {
    gradient:
      'bg-gradient-to-br from-[#DCEFFB] via-[#DCF3EE] to-[#EBE5FC] dark:from-[#1E3144] dark:via-[#1C3836] dark:to-[#2B2444]',
    Icon: Cpu,
  },
  {
    gradient:
      'bg-gradient-to-br from-[#E3F3E6] via-[#FAF0D7] to-[#E8E4FA] dark:from-[#1E3328] dark:via-[#362E1F] dark:to-[#2B2542]',
    Icon: BookOpen,
  },
];

function pickPalette(course) {
  const key = String(course?.category || course?.title || 'course').toLowerCase();
  if (key.includes('security') || key.includes('cyber')) return PALETTES[0];
  if (key.includes('web') || key.includes('react') || key.includes('frontend')) return PALETTES[1];
  if (key.includes('data') || key.includes('sql') || key.includes('db')) return PALETTES[2];
  if (key.includes('ai') || key.includes('ml') || key.includes('os') || key.includes('system')) return PALETTES[3];
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) % PALETTES.length;
  return PALETTES[Math.abs(hash)];
}

export function CourseCover({ course, className = 'h-36', children }) {
  const [imgFailed, setImgFailed] = useState(false);
  const hasCustomCover = Boolean(course?.coverImageKey) && !imgFailed;
  const palette = pickPalette(course);
  const Icon = palette.Icon;

  const src = hasCustomCover
    ? `${api.courseCoverUrl(course._id)}?v=${course.coverUpdatedAt ? new Date(course.coverUpdatedAt).getTime() : 1}`
    : null;

  return (
    <div className={`relative w-full overflow-hidden ${className}`}>
      {hasCustomCover ? (
        <>
          <img
            src={src}
            alt={course?.title || 'Course cover'}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />
        </>
      ) : (
        <div className={`relative h-full w-full flex items-center justify-center ${palette.gradient}`}>
          <div className="pointer-events-none absolute -top-8 -right-8 h-32 w-32 rounded-full bg-white/40 dark:bg-white/5 blur-sm" />
          <div className="pointer-events-none absolute -bottom-10 -left-8 h-28 w-28 rounded-full bg-white/35 dark:bg-white/5 blur-sm" />
          <div
            className="pointer-events-none absolute inset-0 opacity-20 dark:opacity-10"
            style={{
              backgroundImage: 'radial-gradient(currentColor 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          />

          <div className="relative flex flex-col items-center gap-1.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface/80 border border-white/50 dark:border-white/10 shadow-sm backdrop-blur-sm">
              <Icon className="h-6 w-6 text-teal" />
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-widest text-ink/70">
              <Sparkles className="h-2.5 w-2.5" /> {course?.category || 'Course'}
            </span>
          </div>
        </div>
      )}
      {children}
    </div>
  );
}
