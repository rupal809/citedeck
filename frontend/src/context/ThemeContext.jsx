import React, { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);
const STORAGE_KEY = 'citedeck_theme';

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'dark' ? 'dark' : 'light'; // Default: Light mode
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore storage restrictions
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  // Dynamic chart palette synced to active theme
  const chartColors =
    theme === 'dark'
      ? {
          grid: '#2E344A',
          axis: '#A1A8C0',
          tooltipBg: '#232738',
          tooltipBorder: '#3A425E',
          tooltipText: '#F2F4F8',
          tooltipLabel: '#8AD8C7',
          cursor: 'rgba(138, 216, 199, 0.08)',
          primary: '#8AD8C7',
          amber: '#F9C98E',
          rose: '#F8A5A5',
          mutedBar: '#464E6B',
        }
      : {
          grid: '#E6E1D6',
          axis: '#5C646D',
          tooltipBg: '#FFFFFF',
          tooltipBorder: '#E6E1D6',
          tooltipText: '#1B1F24',
          tooltipLabel: '#0F5C5C',
          cursor: 'rgba(15, 92, 92, 0.06)',
          primary: '#0F5C5C',
          amber: '#D97706',
          rose: '#DC2626',
          mutedBar: '#D6CFC2',
        };

  return (
    <ThemeContext.Provider value={{ theme, isDark: theme === 'dark', toggleTheme, chartColors }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
