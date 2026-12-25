import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api/client";
import {
  LEGACY_V3_STORAGE_KEY,
  configureStudyLiveSync,
  getStudyStorageKey,
  useStudyStore,
} from "./store";
import type { AlacEvaluation, ExamAttempt } from "./types/domain";

vi.mock("@/lib/api/client", () => ({
  api: { updateEssay: vi.fn(), deleteEssay: vi.fn(), updateMe: vi.fn() },
}));

const pillar = { score: 1, status: "PASS", feedback: "" } as const;
const evaluation: AlacEvaluation = {
  total_score: 7,
  categorical_answer: pillar,
  legal_basis: { ...pillar, cited_correctly: [], missing_or_inaccurate: [] },
  application: { ...pillar, spotted_facts: [], missed_material_facts: [] },
  conclusion: pillar,
  bar_examiner_overall_note: "",
  improved_version_preserving_voice: "",
};
const attempt = (id: string, extra: Partial<ExamAttempt> = {}): ExamAttempt => ({
  id,
  questionId: "civil-001",
  answer: `Answer ${id}`,
  scratchpad: "",
  highlights: [],
  timeSpentSeconds: 60,
  evaluation,
  createdAt: "2026-12-24T03:00:00Z",
  ...extra,
});
const store = () => useStudyStore.getState();

// Node 26 has its own localStorage that hides jsdom's, so the test brings one.
beforeEach(async () => {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    key: (i: number) => [...data.keys()][i] ?? null,
    get length() {
      return data.size;
    },
  });
  configureStudyLiveSync({ enabled: false });
  await store().switchUser(null);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("a new student", () => {
  it("starts with nothing invented", () => {
    expect(store().attempts).toEqual([]);
    expect(store().profile.name).toBe("");
    expect(store().getAttemptById("demo-1")).toBeUndefined();
    expect(store().resolveQuestion("no-such-question")).toBeUndefined();
  });
});

describe("two people on one computer", () => {
  it("never see each other's work, and both get theirs back", async () => {
    await store().switchUser("ana");
    store().saveAttempt(attempt("a1"));
    await store().switchUser("ben");
    expect(store().attempts).toEqual([]);
    store().saveAttempt(attempt("b1"));
    await store().switchUser(null);
    expect(store().attempts).toEqual([]);
    await store().switchUser("ana");
    expect(store().attempts.map((a) => a.id)).toEqual(["a1"]);
  });

  it("clears the screen before the next person's data is read", () => {
    store().saveAttempt(attempt("a1"));
    const seen: number[] = [];
    const stop = useStudyStore.subscribe((s) => seen.push(s.attempts.length));
    void store().switchUser("ben");
    stop();
    expect(Math.max(...seen)).toBe(0);
  });
});

describe("data saved by older versions", () => {
  const saveV3 = (state: object) =>
    localStorage.setItem(LEGACY_V3_STORAGE_KEY, JSON.stringify({ state, version: 3 }));

  beforeEach(() => localStorage.removeItem(getStudyStorageKey(null)));

  it("keeps real essays, drops the invented ones and the placeholder name", async () => {
    saveV3({ profile: { name: "Patrick" }, attempts: [attempt("demo-1")] });
    await store().switchUser(null);
    expect(store().attempts).toEqual([]);
    expect(store().profile.name).toBe("");

    localStorage.removeItem(getStudyStorageKey(null));
    saveV3({ profile: { name: "Patrick" }, attempts: [attempt("demo-1"), attempt("real")] });
    await store().switchUser(null);
    expect(store().attempts.map((a) => a.id)).toEqual(["real"]);
    expect(store().profile.name).toBe("Patrick");
  });

  it("keeps the essay but not the grade when an error was saved as a grade", async () => {
    saveV3({ attempts: [attempt("a", { evaluation: { error: "boom" } as never })] });
    await store().switchUser(null);
    expect(store().attempts[0]).toMatchObject({ answer: "Answer a", evaluation: undefined });
  });

  it("starts fresh instead of crashing on unreadable data", async () => {
    localStorage.setItem(getStudyStorageKey(null), "{broken");
    await store().switchUser(null);
    expect(store()).toMatchObject({ attempts: [], hasHydrated: true });
  });
});

describe("when the browser refuses to save", () => {
  it("keeps the essay in memory without throwing", () => {
    vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    expect(() => store().saveAttempt(attempt("a1"))).not.toThrow();
    expect(store().attempts).toHaveLength(1);
  });
});

describe("live sync", () => {
  const onError = vi.fn();
  beforeEach(async () => {
    await store().switchUser("ana");
    store().saveAttempt(attempt("a1"));
    configureStudyLiveSync({ enabled: true, onError });
  });

  it("puts a deleted essay back when the server refuses", async () => {
    vi.mocked(api.deleteEssay).mockRejectedValue(new Error("Offline"));
    store().deleteAttempt("a1");
    expect(store().attempts).toHaveLength(0);
    await vi.waitFor(() => expect(store().attempts).toHaveLength(1));
    expect(onError).toHaveBeenCalledWith("Offline");
  });

  it("does not restore one person's essay into another's account", async () => {
    let fail = (_: Error) => {};
    vi.mocked(api.deleteEssay).mockReturnValue(new Promise((_, reject) => (fail = reject)));
    store().deleteAttempt("a1");
    await store().switchUser("ben");
    fail(new Error("Offline"));
    await Promise.resolve();
    await Promise.resolve();
    expect(store().attempts).toEqual([]);
  });
});

describe("clearing this device", () => {
  it("removes this person's work and drafts only", async () => {
    localStorage.setItem("jurisforge-draft:local:civil-001", "{}");
    localStorage.setItem("jurisforge-draft:ana:civil-001", "{}");
    store().saveAttempt(attempt("a1"));
    store().clearLocalData();
    expect(store().attempts).toEqual([]);
    expect(localStorage.getItem("jurisforge-draft:local:civil-001")).toBeNull();
    expect(localStorage.getItem("jurisforge-draft:ana:civil-001")).not.toBeNull();
  });
});
