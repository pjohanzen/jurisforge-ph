import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "var(--bg-canvas)",
        surface: "var(--bg-surface)",
        subtle: "var(--bg-surface-secondary)",
        track: "var(--bg-track)",
        "border-default": "var(--border-subtle)",
        "border-strong": "var(--border-strong)",
        ink: "var(--text-primary)",
        "ink-secondary": "var(--text-secondary)",
        "ink-muted": "var(--text-muted)",
        "accent-primary": "var(--accent-primary)",
        "accent-primary-fg": "var(--accent-primary-fg)",
        "accent-primary-hover": "var(--accent-primary-hover)",
        "accent-soft": "var(--accent-soft)",
        "accent-legal": "var(--accent-primary)",
        "status-pass": "var(--status-pass)",
        "status-alert": "var(--status-alert)",
        "status-caution": "var(--status-caution)",
      },
      // Accent text needs a lighter blue than accent fills to stay readable in dark mode.
      textColor: {
        "accent-primary": "var(--accent-text)",
        "accent-legal": "var(--accent-text)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Inter", "-apple-system", "BlinkMacSystemFont", "SF Pro Display", "sans-serif"],
        serif: ["var(--font-serif)", "Newsreader", "Georgia", "serif"],
        mono: ["var(--font-mono)", "IBM Plex Mono", "ui-monospace", "monospace"],
      },
      transitionTimingFunction: {
        apple: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
