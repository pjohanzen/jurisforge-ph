# JurisForge PH — Codal Cat Asset Pack

Drop-in transparent mascot assets + lightweight React/Next.js component tailored for JurisForge PH's Apple Tactile Craft UI (Light & Dark mode safe).

## Folder Structure

```text
public/mascot/
├── png/          # 512×512 transparent PNGs (all 7 states)
├── webp/         # 512×512 optimized transparent WebPs (recommended for web)
├── animated/     # 256×256 transparent looping WebPs & GIFs (idle, generating, passed)
├── icons/        # 128×128, 64×64, 32×32 transparent square icons
├── sprite-sheet.png
└── manifest.json

components/mascot/
├── CodalCat.tsx  # Drop-in Next.js client component with CSS spring motion & tips
└── mascot.css    # Lightweight keyframes with prefers-reduced-motion support
```

## Included States (All Transparent, Label-Free)

| State | File | When to Use |
| :--- | :--- | :--- |
| `idle` | `/mascot/webp/idle.webp` | Quiet companion in Overview header or Practice Lab empty state |
| `welcome` | `/mascot/webp/welcome.webp` | Greeting / first-time session |
| `generating` | `/mascot/webp/generating.webp` | Practice Lab generating doctrines, flashcards, or hypos |
| `exam-mode` | `/mascot/webp/exam-mode.webp` | Static icon in timed Exam Room (zero motion during countdown) |
| `analyzing` | `/mascot/webp/analyzing.webp` | ALAC X-Ray essay grading loading state |
| `late-night` | `/mascot/webp/late-night.webp` | Auto-activates between 10 PM – 4 AM local time |
| `passed` | `/mascot/webp/passed.webp` | Celebration when scoring ≥75% or completing a flashcard deck |

## Quick Install (Next.js)

1. Copy `public/mascot/` into your project's `public/mascot/` directory.
2. Copy `components/mascot/` into your project's `components/mascot/` (or `src/components/mascot/`) directory.
3. Import and render anywhere — **without adding extra dashboard cards**:

```tsx
import { CodalCat } from "@/components/mascot/CodalCat";

// Compact quiet companion in Overview or Practice Lab empty state
<CodalCat state="idle" size={48} />

// Loading state while generating Study Pack
<CodalCat state="generating" size={64} message="Cross-checking QuAMTO doctrines..." />

// Celebration when ALAC score >= 75%
<CodalCat state="passed" size={68} message="Bar-ready answer! 78% GWA." />
```

## Paste-Ready Antigravity Integration Prompt

> Wire the imported `CodalCat` component (`components/mascot/CodalCat.tsx`) and `/public/mascot/` assets into JurisForge PH **without adding any new dashboard cards**:
> 1. Show `<CodalCat state="idle" size={44} />` subtly beside the Overview greeting/header strip (auto-switching to `late-night` from 10 PM–4 AM) with a `Hide companion` preference in Profile/Settings persisted in `localStorage`.
> 2. Use `<CodalCat state="generating" size={64} />` during Practice Lab study-pack & hypothetical generation loading states with rotating PH law status messages.
> 3. Use `<CodalCat state="analyzing" size={64} />` during ALAC essay grading and `<CodalCat state="passed" size={64} />` when a student scores ≥75% or finishes a Practice Lab flashcard deck.
> 4. Keep Exam Room distraction-free (do not animate during timed countdowns).
