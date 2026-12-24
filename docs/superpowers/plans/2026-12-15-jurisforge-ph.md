# JurisForge PH Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a local-first Philippine Bar and law-school essay simulator with Examplify-style exam flow, ALAC grading/review, and Supabase-ready analytics.

**Architecture:** Next.js App Router with typed domain models, curated in-code questions for zero-setup use, client-side Zustand/localStorage state for active sessions, and a route-handler grading boundary that uses Gemini when configured and a deterministic fallback otherwise. Supabase migrations/helpers are included as the persistence seam without making local demo use dependent on credentials.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS, lucide-react, react-resizable-panels, Zustand, @google/genai, @supabase/supabase-js, Vitest.

**Spec:** `antigravity_technical_handoff.md` (provided attachment; source copy unavailable in workspace).

## Global Constraints

- App Router and TypeScript.
- Exam sessions default to 12 minutes / 720 seconds.
- ALAC totals 10 points: Answer 2, Legal Basis 3, Application 4, Conclusion 1.
- Gemini grading must use the exact `AlacEvaluation` field names and statuses.
- The app must remain usable when `GEMINI_API_KEY`, Supabase URL, or Supabase anon key are absent.
- Exam mode disables browser spellcheck and provides only Bold, Italic, and Underline controls.

## Review Focus

- Empty or malformed answers must still return a complete 4-pillar evaluation — covered by grader fallback tests.
- Timer expiry must submit exactly once and not produce negative time — covered by exam session utility tests.
- Highlighting must preserve overlapping selections and clear cleanly — covered by highlight utility tests.
- Missing environment variables must not crash route modules at import time — covered by fallback grader test.
- Review rewrite must preserve the parent attempt relationship — covered by review route/component integration behavior.

### Task 1: Scaffold and shared domain

Create the Next.js/Tailwind/Vitest configuration, typed exam models, Philippine syllabus/question fixtures, and tested pure utilities for highlights, timer, and fallback grading.

### Task 2: Exam simulator

Build the dashboard launch surface and `/exam/[sessionId]` split-screen experience with highlighting, editor, scratchpad, timer, submit confirmation, and local persistence.

### Task 3: ALAC grading and review

Add the Gemini structured-output grader route with deterministic fallback and the review/rewrite screen.

### Task 4: Supabase seam and migration

Add the schema migration and browser/server client helpers; keep demo flow local-first.

### Task 5: Verification

Run tests, TypeScript checks, production build, and smoke-test the primary route flow.
