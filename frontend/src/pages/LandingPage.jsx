import React from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpenCheck,
  ArrowRight,
  Quote,
  ShieldCheck,
  Timer,
  Upload,
  CheckCircle2,
  BarChart3,
  Sun,
  Moon,
  Sparkles,
  Layers,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export function LandingPage() {
  const { isDark, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col relative overflow-x-hidden">
      {/* Subtle full-width navbar */}
      <header className="sticky top-0 z-30 border-b border-borderWarm/70 bg-paper/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 sm:px-8">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal shadow-sm transition group-hover:scale-105 group-hover:shadow-glow"
              style={{ color: 'var(--c-on-teal)' }}
            >
              <BookOpenCheck className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="font-serif text-xl font-bold tracking-tight text-ink">
                Cite<span className="text-teal">Deck</span>
              </div>
              <div className="text-[10px] font-medium tracking-wider text-muted">
                Learning Studio
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted">
            <a href="#features" className="hover:text-ink transition">Features</a>
            <a href="#how-it-works" className="hover:text-ink transition">How it works</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-borderWarm bg-surface text-ink transition hover:border-teal/40"
            >
              {isDark ? <Sun className="h-4 w-4 text-amberFlag" /> : <Moon className="h-4 w-4 text-lavender" />}
            </button>
            <Link to="/login" className="btn-ghost text-sm px-3.5 py-2">
              Sign In
            </Link>
            <Link to="/register" className="btn-primary text-sm py-2 px-4">
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Main single seamless canvas */}
      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-5xl px-5 pt-16 pb-14 sm:pt-24 sm:pb-20 text-center space-y-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal/25 bg-teal-soft px-4 py-1.5 text-xs font-medium text-teal">
            <Sparkles className="h-3.5 w-3.5" />
            Built for curious learners & thoughtful educators
          </div>

          <h1 className="mx-auto max-w-3xl font-serif text-4xl sm:text-5xl md:text-6xl font-semibold leading-[1.1] tracking-tight text-ink">
            Turn study notes into{' '}
            <span className="italic font-normal text-teal">trustworthy</span> quizzes in minutes.
          </h1>

          <p className="mx-auto max-w-2xl text-base sm:text-lg text-muted leading-relaxed">
            Upload your course notes, review AI-drafted questions backed by exact source quotes, and run fair timed assessments with clear progress insights.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
            <Link to="/register" className="btn-primary px-6 py-3 text-sm">
              Get Started Free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/login" className="btn-secondary px-6 py-3 text-sm">
              Sign In to Dashboard
            </Link>
          </div>

          {/* Interactive-looking sample verified question preview card */}
          <div className="mx-auto mt-10 max-w-2xl card-editorial p-6 text-left space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-sand px-2.5 py-0.5 text-[11px] font-medium text-ink">
                  Authentication & Security
                </span>
                <span className="rounded-full border border-amberFlag/30 bg-amberFlag-soft px-2.5 py-0.5 text-[11px] font-medium text-amberFlag">
                  Medium
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-sageOk/30 bg-sageOk-soft px-2.5 py-0.5 font-mono text-[11px] font-medium text-sageOk">
                <CheckCircle2 className="h-3 w-3" /> 100% Source Match
              </span>
            </div>

            <p className="font-sans text-sm sm:text-base font-bold text-ink">
              Why are HttpOnly cookies safer than browser localStorage for storing session tokens?
            </p>

            <div className="grid gap-2 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-sageOk/40 bg-sageOk-soft/70 px-3 py-2.5 font-semibold text-sageOk">
                A. Client-side scripts cannot read them
              </div>
              <div className="rounded-xl border border-borderWarm bg-paper/70 px-3 py-2.5 text-muted">
                B. They compress database tables
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-borderWarm bg-elevated/70 p-3 text-xs">
              <Quote className="h-4 w-4 shrink-0 text-teal mt-0.5" />
              <div className="text-muted">
                <span className="font-mono text-[10px] text-ink font-semibold">web_security_notes.pdf · C2</span>
                <p className="italic text-ink/85 mt-0.5">
                  “Storing tokens inside HttpOnly cookies protects sessions against cross-site scripting theft…”
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="mx-auto max-w-6xl px-5 py-14 sm:px-8 space-y-10">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <p className="text-xs font-medium uppercase tracking-widest text-teal">Why CiteDeck</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-ink">
              Everything you need for confident assessments
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                Icon: Quote,
                tone: 'bg-teal-soft text-teal border-teal/20',
                title: 'Verified Source Quotes',
                desc: 'Every question is linked to the exact paragraph in your uploaded PDF, DOCX, or DOC notes so instructors review faster.',
              },
              {
                Icon: ShieldCheck,
                tone: 'bg-lavender-soft text-lavender border-lavender/20',
                title: 'Built-In Content Safety',
                desc: 'Uploaded notes are scanned automatically, unsafe files are rejected, and low-confidence questions are flagged before publishing.',
              },
              {
                Icon: Timer,
                tone: 'bg-amberFlag-soft text-amberFlag border-amberFlag/20',
                title: 'Fair Timed Quizzes',
                desc: 'Questions and answer choices shuffle uniquely for every attempt, with strict countdown timers and zero answer leaks.',
              },
              {
                Icon: Layers,
                tone: 'bg-sageOk-soft text-sageOk border-sageOk/20',
                title: 'Topic Coverage Analysis',
                desc: 'Spot missing or under-covered syllabus topics visually and generate focused questions in one click.',
              },
              {
                Icon: Sparkles,
                tone: 'bg-crimsonGuard-soft text-crimsonGuard border-crimsonGuard/20',
                title: 'Custom Difficulty Balance',
                desc: 'Pick presets or tailor the exact mix of Easy, Medium, and Hard questions to match your class goals.',
              },
              {
                Icon: BarChart3,
                tone: 'bg-teal-soft text-teal border-teal/20',
                title: 'Actionable Insights',
                desc: 'Track topic accuracy and let students jump straight back to the exact study section for any missed question.',
              },
            ].map(({ Icon, tone, title, desc }) => (
              <div key={title} className="card-interactive p-6 space-y-3">
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl border ${tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-sans text-base font-bold text-ink">{title}</h3>
                <p className="text-sm text-muted leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it Works */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-5 py-14 sm:px-8 space-y-10">
          <div className="card-editorial p-8 sm:p-10 space-y-8">
            <div className="text-center space-y-1.5">
              <p className="text-xs font-medium uppercase tracking-widest text-teal">Simple Workflow</p>
              <h2 className="text-3xl font-bold text-ink">From notes to graded insights in 3 steps</h2>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {[
                {
                  step: '01',
                  Icon: Upload,
                  title: 'Upload Study Notes',
                  desc: 'Drop PDF, DOCX, or DOC files into your course. Topics are organized automatically.',
                },
                {
                  step: '02',
                  Icon: CheckCircle2,
                  title: 'Review & Approve',
                  desc: 'Edit, verify source quotes, balance difficulty, and publish only approved questions.',
                },
                {
                  step: '03',
                  Icon: BarChart3,
                  title: 'Assess & Improve',
                  desc: 'Students take timed shuffled quizzes and receive direct links to revise weak spots.',
                },
              ].map(({ step, Icon, title, desc }) => (
                <div key={step} className="space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-teal bg-teal-soft rounded-lg px-2 py-1">
                      {step}
                    </span>
                    <Icon className="h-4 w-4 text-muted" />
                  </div>
                  <h3 className="font-sans text-base font-bold text-ink">{title}</h3>
                  <p className="text-sm text-muted leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2 border-t border-borderWarm">
              <Link to="/register" className="btn-primary px-6 py-2.5 text-sm">
                Create Your Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/login" className="btn-secondary px-6 py-2.5 text-sm">
                Sign In
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-borderWarm/70 py-6">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-2 px-5 text-xs text-muted sm:px-8">
          <span>
            <strong className="text-ink">CiteDeck</strong> — Smarter study materials, fair assessments.
          </span>
          <span>© {new Date().getFullYear()} CiteDeck Learning Studio</span>
        </div>
      </footer>
    </div>
  );
}
