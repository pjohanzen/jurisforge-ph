"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { motion } from "framer-motion";
import { Monitor, Moon, Sun } from "lucide-react";
import { springs } from "@/lib/motion";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "jurisforge-theme";

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (next: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  resolvedTheme: "light",
  setTheme: () => {},
});

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyThemeToDocument(pref: ThemePreference): ResolvedTheme {
  const resolved = pref === "system" ? getSystemTheme() : pref;
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.toggle("dark", resolved === "dark");
    root.style.colorScheme = resolved;
  }
  return resolved;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>("light");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");

  useEffect(() => {
    let initial: ThemePreference = "light";
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark" || saved === "system") {
        initial = saved;
      }
    } catch {
      // Ignore storage access restrictions
    }
    setThemeState(initial);
    setResolvedTheme(applyThemeToDocument(initial));
  }, []);

  useEffect(() => {
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      setResolvedTheme(applyThemeToDocument("system"));
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);
    setResolvedTheme(applyThemeToDocument(next));
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

const THEME_OPTIONS = [
  { id: "light" as const, label: "Light", icon: Sun },
  { id: "dark" as const, label: "Dark", icon: Moon },
  { id: "system" as const, label: "System", icon: Monitor },
];

export function ThemeToggle({
  compact = false,
  layoutGroup = "theme",
}: {
  compact?: boolean;
  layoutGroup?: string;
}) {
  const { theme, setTheme } = useTheme();

  return (
    <div
      role="radiogroup"
      aria-label="Color theme"
      className="apple-segmented inline-flex items-center gap-0.5"
    >
      {THEME_OPTIONS.map((opt) => {
        const active = theme === opt.id;
        const Icon = opt.icon;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${opt.label} theme`}
            title={`${opt.label} theme`}
            onClick={() => setTheme(opt.id)}
            className={`relative flex items-center justify-center rounded-[7px] transition-colors active:scale-[0.96] ${
              compact ? "h-7 w-7" : "h-7 gap-1.5 px-2.5 text-xs font-medium"
            } ${
              active
                ? "font-semibold text-ink"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {active && (
              <motion.span
                layoutId={`theme-thumb-${layoutGroup}`}
                transition={springs.snappy}
                className="apple-segmented-thumb absolute inset-0"
              />
            )}
            <Icon size={13} strokeWidth={1.8} className="relative z-10 shrink-0" />
            {!compact && (
              <span className="relative z-10 hidden sm:inline">{opt.label}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Single-button cycling theme toggle (Light -> Dark -> System) for compact Mobile/Tablet headers */
export function ThemeCycleButton() {
  const { theme, setTheme } = useTheme();

  const nextTheme: ThemePreference =
    theme === "light" ? "dark" : theme === "dark" ? "system" : "light";

  const Icon =
    theme === "dark" ? Moon : theme === "system" ? Monitor : Sun;

  const label =
    theme === "dark" ? "Dark" : theme === "system" ? "System" : "Light";

  return (
    <button
      type="button"
      onClick={() => setTheme(nextTheme)}
      aria-label={`Theme: ${label}. Tap to switch to ${nextTheme}.`}
      title={`Theme: ${label} (click to cycle)`}
      className="apple-btn-secondary flex h-9 w-9 shrink-0 items-center justify-center text-ink-secondary hover:text-ink"
    >
      <Icon size={15} strokeWidth={1.9} />
    </button>
  );
}
