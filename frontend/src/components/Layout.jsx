import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpenCheck,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  TrendingUp,
  Compass,
  Sparkles,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export function Layout({ children }) {
  const { user, aiMode, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems =
    user?.role === 'instructor'
      ? [
          { to: '/instructor', label: 'My Courses', icon: LayoutDashboard },
          { to: '/instructor/audit', label: 'Safety Log', icon: ShieldCheck },
        ]
      : [
          { to: '/student', label: 'Explore', icon: Compass },
          { to: '/student/progress', label: 'Progress', icon: TrendingUp },
        ];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-borderWarm/80 bg-paper/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              to={user?.role === 'instructor' ? '/instructor' : '/student'}
              className="flex items-center gap-2.5 group"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal shadow-sm transition-all duration-200 group-hover:scale-105 group-hover:shadow-glow" style={{ color: 'var(--c-on-teal)' }}>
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

            {user && (
              <nav className="hidden md:flex items-center gap-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.to === '/instructor' || item.to === '/student'
                      ? location.pathname === item.to
                      : location.pathname.startsWith(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all duration-200 ${
                        active
                          ? 'bg-teal-soft text-teal border border-teal/25 font-semibold'
                          : 'text-muted border border-transparent hover:bg-elevated hover:text-ink'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-borderWarm bg-elevated text-ink transition-all duration-200 hover:border-teal/40 hover:text-teal"
            >
              {isDark ? <Sun className="h-4 w-4 text-amberFlag" /> : <Moon className="h-4 w-4 text-lavender" />}
            </button>

            <span
              title={
                aiMode === 'gemini'
                  ? 'Connected to Gemini AI'
                  : 'Running in offline preview mode'
              }
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                aiMode === 'gemini'
                  ? 'border-sageOk/30 bg-sageOk-soft text-sageOk'
                  : 'border-lavender/30 bg-lavender-soft text-lavender'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              {aiMode === 'gemini' ? 'AI Ready' : 'Preview Mode'}
            </span>

            {user && (
              <div className="flex items-center gap-2.5 border-l border-borderWarm pl-3">
                <div className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full bg-lavender-soft border border-lavender/25 text-xs font-bold text-lavender">
                  {user.name?.charAt(0)?.toUpperCase() || 'U'}
                </div>
                <div className="hidden sm:block leading-tight">
                  <div className="text-sm font-semibold text-ink">{user.name}</div>
                  <div className="text-[11px] capitalize text-muted">
                    {user.role}
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="btn-ghost"
                  title="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">{children}</main>

      <footer className="border-t border-borderWarm/70 bg-paper/60 py-4">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-2 px-4 text-xs text-muted sm:px-6">
          <span>
            <strong className="text-ink">CiteDeck</strong> — Smarter study materials, fair assessments.
          </span>
          <span>Every question backed by its exact source</span>
        </div>
      </footer>
    </div>
  );
}
