import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpenCheck,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  GraduationCap,
  PenTool,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export function AuthPage({ initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode);
  const { isDark, toggleTheme } = useTheme();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    setMode(initialMode);
    setError('');
  }, [initialMode]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user =
        mode === 'login'
          ? await login({ email: form.email, password: form.password })
          : await register(form);
      navigate(user.role === 'instructor' ? '/instructor' : '/student');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const fillDemo = (role) => {
    setMode('login');
    setError('');
    setForm({
      ...form,
      email: role === 'instructor' ? 'instructor@citedeck.dev' : 'student@citedeck.dev',
      password: 'DemoPass123!',
    });
  };

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      {/* Unified minimal top bar */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink transition"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>

        <button
          onClick={toggleTheme}
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle theme"
          className="inline-flex items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-teal/40"
        >
          {isDark ? <Sun className="h-3.5 w-3.5 text-amberFlag" /> : <Moon className="h-3.5 w-3.5 text-lavender" />}
          <span>{isDark ? 'Light' : 'Dark'}</span>
        </button>
      </header>

      {/* Clean single centered auth card */}
      <div className="flex-1 flex items-center justify-center px-5 pb-14 pt-4">
        <div className="w-full max-w-md space-y-6">
          <Link to="/" className="flex items-center justify-center gap-2.5 group">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal shadow-sm transition group-hover:shadow-glow"
              style={{ color: 'var(--c-on-teal)' }}
            >
              <BookOpenCheck className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="font-serif text-2xl font-bold tracking-tight text-ink">
                Cite<span className="text-teal">Deck</span>
              </div>
              <div className="text-[10px] font-medium tracking-wider text-muted">
                Learning Studio
              </div>
            </div>
          </Link>

          <div className="card-editorial p-7 sm:p-8 space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-bold text-ink">
                {mode === 'login' ? 'Welcome back' : 'Create your account'}
              </h1>
              <p className="text-sm text-muted mt-1">
                {mode === 'login'
                  ? 'Sign in to access your courses, notes, and quizzes.'
                  : 'Get started as an instructor or join as a student.'}
              </p>
            </div>

            <div className="grid grid-cols-2 rounded-xl bg-sand p-1 border border-borderWarm">
              {[
                { id: 'login', label: 'Sign In', to: '/login' },
                { id: 'register', label: 'Create Account', to: '/register' },
              ].map((tab) => (
                <Link
                  key={tab.id}
                  to={tab.to}
                  className={`rounded-lg py-2 text-center text-xs font-semibold transition-all duration-200 ${
                    mode === tab.id
                      ? 'bg-surface text-ink shadow-sm border border-borderWarm'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </Link>
              ))}
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-crimsonGuard/35 bg-crimsonGuard-soft p-3 text-xs text-crimsonGuard">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-ink">Full Name</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      placeholder="Your name"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="input-editorial"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-ink">I am a</label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {[
                        { value: 'student', label: 'Student', Icon: GraduationCap },
                        { value: 'instructor', label: 'Instructor', Icon: PenTool },
                      ].map(({ value, label, Icon }) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setForm({ ...form, role: value })}
                          className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-all duration-200 ${
                            form.role === value
                              ? 'border-teal/50 bg-teal-soft text-teal'
                              : 'border-borderWarm bg-paper/70 text-muted hover:text-ink'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-editorial"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="input-editorial"
                />
              </div>

              <button type="submit" disabled={busy} className="btn-primary w-full">
                {busy ? 'Signing in...' : mode === 'login' ? 'Continue to CiteDeck' : 'Create Account'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="border-t border-borderWarm pt-4 space-y-2.5">
              <div className="text-[11px] font-medium text-muted text-center">
                Try a demo account
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => fillDemo('instructor')}
                  className="btn-secondary text-xs py-2"
                >
                  <PenTool className="h-3.5 w-3.5 text-lavender" />
                  Instructor
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('student')}
                  className="btn-secondary text-xs py-2"
                >
                  <GraduationCap className="h-3.5 w-3.5 text-teal" />
                  Student
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
