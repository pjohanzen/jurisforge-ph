---
trigger: glob
globs: "**/*.tsx, **/*.css"
description: "Apple Tactile Craft design tokens, elevation system, segmented controls, and Anti-AI-Slop rules for JurisForge PH."
---

# JurisForge PH — Design System: Apple Tactile Craft

Inspired by macOS Tahoe, Things 3, Craft, and Apple Health. Interfaces should feel alive, calm, tactile, and effortlessly scannable during long Philippine law-study sessions—strictly avoiding generic AI-slop aesthetics.

---

## 1. Color & Surface Tokens (Apple-Calibrated Light Default + True macOS Dark)

### Light Mode (Default when no preference is stored)
- `--bg-canvas`: `#F5F5F7` (Apple soft neutral canvas so white cards pop naturally)
- `--bg-surface`: `#FFFFFF` (crisp elevated card surface)
- `--bg-surface-secondary`: `#F9F9FB` (subtle nested surfaces)
- `--bg-track`: `#E8E8ED` (recessed macOS segmented control track)
- `--bg-chrome`: `rgba(255, 255, 255, 0.78)` with `backdrop-filter: blur(20px) saturate(180%)` (ONLY for sticky top navbar & floating toolbars—never on content cards)
- `--border-subtle`: `rgba(0, 0, 0, 0.08)`
- `--border-strong`: `rgba(0, 0, 0, 0.14)`
- `--text-primary`: `#1D1D1F` (Apple ink)
- `--text-secondary`: `#6E6E73`
- `--text-muted`: `#86868B`
- `--accent-primary`: `#0066CC` (hover `#0055B3`, solid button text `#FFFFFF`)
- `--accent-soft`: `rgba(0, 102, 204, 0.10)`

### Dark Mode (macOS System Dark — neutral charcoal, NEVER cold blue-navy)
- `--bg-canvas`: `#111113`
- `--bg-surface`: `#1C1C1E`
- `--bg-surface-secondary`: `#242426`
- `--bg-track`: `#2C2C2E`
- `--bg-chrome`: `rgba(28, 28, 30, 0.78)` with `backdrop-filter: blur(20px) saturate(180%)`
- `--border-subtle`: `rgba(255, 255, 255, 0.09)`
- `--border-strong`: `rgba(255, 255, 255, 0.16)`
- `--text-primary`: `#F5F5F7`
- `--text-secondary`: `#A1A1A6`
- `--text-muted`: `#8E8E93`
- `--accent-primary`: `#0A84FF` (hover `#409CFF`, solid button text `#FFFFFF`)
- `--accent-soft`: `rgba(10, 132, 255, 0.16)`

### Calibrated Semantic Colors (Crisp, never neon)
- **Success / Passing (`--status-pass`):** `#16A34A` (light) / `#30D158` (dark) with soft 12% tint pill background
- **Streak / Highlight (`--status-caution`):** `#D97706` (light) / `#FF9F0A` (dark) with soft 12% tint
- **Weak / Alert (`--status-alert`):** `#DC2626` (light) / `#FF453A` (dark) with soft 12% tint

---

## 2. Tactile Elevation, Geometry & Motion

- **Cards (`.apple-card`, `rounded-[14px]`):** `1px solid var(--border-subtle)`, multi-layer ambient shadow in light mode (`0 1px 2px rgba(0,0,0,0.04), 0 4px 16px rgba(0,0,0,0.04)`), subtle top specular inner highlight in dark mode (`inset 0 1px 0 rgba(255,255,255,0.06)`).
- **Buttons (`rounded-[10px]`):** Tactile press feedback (`active:scale-[0.98]`), smooth `200ms cubic-bezier(0.22, 1, 0.36, 1)` transitions. Primary CTA uses `--accent-primary` with crisp top inner highlight—no neon glow shadows.
- **Segmented Controls (`rounded-[10px]`):** Soft recessed track (`--bg-track`, `p-1`) with an elevated solid white/charcoal active thumb and soft drop shadow (`0 1px 3px rgba(0,0,0,0.10)`).
- **Progress Tracks:** Tactile `8px` (`h-2`) `rounded-full` tracks with Apple Blue / Neutral fills for passing/normal bars and Crimson `--status-alert` ONLY for weak/alert states.
- **Hover Lift:** Interactive cards lift subtly (`hover:-translate-y-[1px]`); interactive list rows shift chevrons (`group-hover:translate-x-0.5`).

---

## 3. Typography

- **UI & Headings (`--font-sans`):** `Inter` with tight Apple tracking (`tracking-[-0.02em]` to `tracking-[-0.025em]`) for crisp native clarity.
- **Long-Form Legal Reading (`--font-serif`, `.serif`):** `Newsreader` reserved strictly for Exam Room Bar problem prompts, fact patterns, essay writing, and codal/doctrine passages.
- **Tabular Metrics (`--font-mono`, `.font-mono-tabular`):** `IBM_Plex_Mono` (`weight: ["400", "500", "600"]`) with `tabular-nums` for GWA percentages, ALAC scores, subject weights, countdown timers, and word counts.

---

## 4. Strict Anti-AI-Slop Guardrails (Zero Occurrences Allowed)

- NO purple/indigo-to-teal mesh gradients (`bg-gradient-*` backgrounds).
- NO glowing neon button shadows (`shadow-purple-*`, `shadow-indigo-*`).
- NO tilted or rotated cards (`rotate-*`).
- NO sparkle (`✨`, `Sparkles`) or magic-wand (`Wand2`, `WandSparkles`) icons or cheesy marketing hero banners.
- NO `Generate Hypo` feature or `"hypothetical"` terminology in UI copy; use authentic Philippine Bar language (`Bar Problem`, `SC Bar Question`, `QuAMTO`, `Fact Pattern`).
- NO glassmorphism (`backdrop-blur-*`) on content cards (frosted glass is strictly reserved for sticky navigation chrome and floating overlays per Apple HIG).
- NO Forms Lab routes, components, or links (`/practical`, `/forms-lab`). Use **Practice Lab** (`/practice-lab`) with zero nested cards inside cards.

---

## 5. Mobile, Tablet & Play Store (PWA / TWA) Standards

- **Breakpoints:** Mobile-first scaling across phones (`360px–430px`), portrait tablets (`768px–1023px`, `md:`), landscape tablets & desktops (`>= 1024px`, `lg:` / `1280px–1440px+`). Zero horizontal overflow on any viewport.
- **Touch Targets & Inputs:** Minimum `44px × 44px` (`min-h-[44px]`) tap targets on phones for primary navigation, CTAs, flashcard ratings, and Quick Recit buttons. Mobile `<input>` and `<textarea>` elements use `text-base` (`16px`) on `< 640px` to prevent browser auto-zoom. Apply `touch-action: manipulation` on interactive elements.
- **Adaptive Navigation Chrome:** Fixed frosted-glass **Mobile Bottom Tab Bar** (`md:hidden`, `pb-[env(safe-area-inset-bottom)]`) for the 5 primary routes, automatically hidden during active timed Exam Room / Sprint sessions. Scrollable page containers reserve `pb-24 md:pb-12` clearance.
- **Exam Room Ergonomics:** Full-height `h-[100dvh]` viewport with a sticky `Fact Pattern | Write Answer` segmented switcher on `< 1024px` (preserving mounted draft text & highlights), switching to side-by-side resizable split-pane on `>= 1024px`.
- **Safe-Area & PWA Manifest:** Export Next.js `viewport` with `viewportFit: "cover"` and dynamic light/dark `themeColor`; maintain `src/app/manifest.ts` with verified icon paths for Play Store TWA / Capacitor readiness.
- **Codal Cat Responsive Scaling:** Never hardcode desktop-only pixel sizes on Codal Cat. Scale proportionally (`CodalCatCompanion`: `56px` phone / `68px` tablet / `80px` desktop; `AlacMascotCoach`: `68px` / `84px` / `96px`; Practice Lab & ALAC loading/celebration: `88px` / `108px` / `124px`). Persist drag positions as normalized viewport ratios (`0..1`), clamp above the Mobile Bottom Tab Bar (`bottom >= 92px` on `< 768px`), constrain thought bubbles to `max-w-[min(240px,calc(100vw-2rem))]`, and render Codal Cat's menu & `Quick Recit` as a single unified, un-dimmed portaled floating frosted popover (`rounded-[16px]`, `z-[70]`, viewport-clamped above or below Codal Cat) across all viewports from `344px` foldables to `1440px` desktops.
