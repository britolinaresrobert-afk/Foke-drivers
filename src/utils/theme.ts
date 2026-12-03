import { useEffect, useState } from 'react';

export type ThemePreference = 'auto' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

/**
 * Determines light (06:00–18:59) vs dark (19:00–05:59) theme from the system clock.
 */
export function getThemeForSystemHour(date: Date = new Date()): ResolvedTheme {
  const hour = date.getHours();
  return hour >= 6 && hour < 19 ? 'light' : 'dark';
}

export function getFormattedSystemTime(date: Date = new Date()): string {
  return date.toLocaleTimeString('es-DO', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function useSystemTimeTheme(preference: ThemePreference): {
  resolvedTheme: ResolvedTheme;
  systemTheme: ResolvedTheme;
  systemTimeLabel: string;
} {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const syncClock = () => setNow(new Date());
    const intervalId = window.setInterval(syncClock, 30000);
    window.addEventListener('focus', syncClock);
    document.addEventListener('visibilitychange', syncClock);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncClock);
      document.removeEventListener('visibilitychange', syncClock);
    };
  }, []);

  const systemTheme = getThemeForSystemHour(now);
  const resolvedTheme: ResolvedTheme =
    preference === 'auto' ? systemTheme : preference;
  const systemTimeLabel = getFormattedSystemTime(now);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  return {
    resolvedTheme,
    systemTheme,
    systemTimeLabel,
  };
}
