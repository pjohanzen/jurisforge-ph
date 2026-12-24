import { test as base, expect, type Page } from "@playwright/test";
import { buildSampleAttempts } from "../../src/lib/sample-data";
import { computeSessionReport } from "../../src/lib/exam/session-report";
import { sampleQuestions } from "../../src/lib/syllabus/ph-subjects";
import type {
  ExamAttempt,
  ExamQuestion,
  ExamSprintSession,
  StudyProfile,
} from "../../src/lib/types/domain";

export const PROFILE: StudyProfile = {
  name: "Test Student",
  role: "bar_reviewee",
  yearLevel: null,
  targetBarYear: 2027,
  defaultMode: "SC_BAR",
  timerMinutes: 12,
  targetScore: 8.5,
  dailyGoal: 3,
  showCompanion: true,
  onboardingCompleted: true,
  planTier: "free",
  planExpiresAt: null,
};

export const attempts: ExamAttempt[] = buildSampleAttempts();
export const reviewedAttempt = attempts[0];

const subjects = ["political", "commercial-tax", "civil", "labor", "criminal", "remedial-ethics"];
const oneEach = subjects.map(
  (subject) => sampleQuestions.find((q) => q.spjiSubjectId === subject) as ExamQuestion
);

const blankDrafts = (questions: ExamQuestion[]) =>
  Object.fromEntries(
    questions.map((q) => [
      q.id,
      { questionId: q.id, answer: "", scratchpad: "", highlights: [], flagged: false },
    ])
  );

export const openMock: ExamSprintSession = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Mini Mock Bar",
  kind: "MOCK_BAR_6",
  mode: "SC_BAR",
  questionIds: oneEach.map((q) => q.id),
  totalTimeSeconds: 72 * 60,
  remainingSeconds: 72 * 60,
  drafts: blankDrafts(oneEach),
  status: "IN_PROGRESS",
  questions: oneEach,
  createdAt: new Date().toISOString(),
};

/** Three graded, one blank, two never graded. */
const mockAttempts: ExamAttempt[] = oneEach.slice(0, 3).map((q, i) => ({
  ...attempts[i % attempts.length],
  id: `22222222-2222-4222-8222-22222222222${i}`,
  questionId: q.id,
  sprintId: "33333333-3333-4333-8333-333333333333",
}));

export const finishedMock: ExamSprintSession = {
  ...openMock,
  id: "33333333-3333-4333-8333-333333333333",
  remainingSeconds: 0,
  status: "SUBMITTED",
  submittedAt: new Date().toISOString(),
  drafts: Object.fromEntries(
    oneEach.map((q, i) => [
      q.id,
      {
        questionId: q.id,
        answer: mockAttempts[i]?.answer ?? (i === 3 ? "" : "No. The claim fails for want of cause."),
        scratchpad: "",
        highlights: [],
        flagged: i === 4,
        attemptId: mockAttempts[i]?.id,
      },
    ])
  ),
  report: computeSessionReport(
    oneEach.map((q, i) => ({
      questionId: q.id,
      attemptId: mockAttempts[i]?.id ?? null,
      spjiSubjectId: q.spjiSubjectId,
      totalScore: mockAttempts[i]?.evaluation?.total_score ?? null,
    }))
  ),
};

export const storedStudy = {
  profile: PROFILE,
  attempts: [...mockAttempts, ...attempts],
  customQuestions: [],
  sprints: [openMock, finishedMock],
  packs: [],
  flaggedQuestionIds: [attempts[0].questionId],
};

type Theme = "light" | "dark";

/** Fills localStorage once, before any page script runs. A later visit keeps what the app saved. */
export async function seed(
  page: Page,
  { study, theme = "light" }: { study?: unknown; theme?: Theme } = {}
) {
  await page.addInitScript(
    ({ value, pref }) => {
      if (localStorage.getItem("e2e-seeded")) return;
      localStorage.setItem("e2e-seeded", "1");
      localStorage.setItem("jurisforge-theme", pref);
      if (value) localStorage.setItem("jurisforge-study-v4:local", JSON.stringify(value));
    },
    { value: study ?? null, pref: theme }
  );
}

/** Console errors, page errors and failed requests. Tests remove the ones they expect. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => errors.push(`page: ${error.message}`));
  page.on("response", (response) => {
    if (response.status() >= 400) {
      errors.push(`http ${response.status()}: ${new URL(response.url()).pathname}`);
    }
  });
  return errors;
}

export const test = base;
export { expect };
