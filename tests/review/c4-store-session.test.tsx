/**
 * C4 adversarial review: store hydration and the session marker (D2-12, D2-13).
 * RED tests reproduce a defect; PASS tests prove a fix that holds.
 */
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SessionProvider, useSession } from "@/components/session/SessionProvider";
import { SESSION_USER_KEY } from "@/components/session/account-check";
import { stubWebStorage } from "@/components/exam/ExamTestStorage";
import { api } from "@/lib/api/client";
import { getFallbackEvaluation } from "@/lib/exam-utils";
import { useStudyStore } from "@/lib/store";
import type { ExamAttempt } from "@/lib/types/domain";

let mockPathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => mockPathname }));

vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return { ...actual, api: { ...actual.api, me: vi.fn() } };
});

function attempt(id: string): ExamAttempt {
  return {
    id,
    questionId: "civil-001",
    answer: "No. The sale is void.",
    scratchpad: "",
    highlights: [],
    timeSpentSeconds: 60,
    evaluation: { ...getFallbackEvaluation("No."), source: "ai", total_score: 8 },
    createdAt: "2026-12-24T00:00:00.000Z",
  };
}

function meFor(id: string) {
  return {
    mode: "live",
    user: { id, email: `${id}@example.com` },
    profile: null,
    plan: { tier: "free", expiresAt: null },
    usage: { meters: {}, resetAt: "2026-12-25T16:00:00.000Z" },
    features: { ai: true, billing: false },
  } as never;
}

function Probe() {
  const { status, me } = useSession();
  const id = me && "user" in me && me.user ? me.user.id : "none";
  return <p>{`${status}:${id}`}</p>;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
}

beforeEach(async () => {
  stubWebStorage();
  vi.clearAllMocks();
  mockPathname = "/";
  await useStudyStore.getState().switchUser(null);
});

afterEach(cleanup);

describe("C4 server deletion and the local study cache", () => {
  it("RED: an essay deleted on the server comes back after a reload because hydration keeps local-only attempts", async () => {
    const store = useStudyStore.getState();
    await store.switchUser("student-a");
    store.saveAttempt(attempt("deleted-elsewhere"));
    // Reload: the cached slice is read, then the server library (without the deleted essay) arrives.
    await useStudyStore.getState().switchUser("student-a");
    expect(useStudyStore.getState().attempts).toHaveLength(1);
    useStudyStore.getState().hydrateFromServer({
      attempts: [],
      questions: [],
      packs: [],
      sessions: [],
      nextCursor: null,
    } as never);

    expect(useStudyStore.getState().attempts).toHaveLength(0);
  });

  it("PASS: an essay graded while the library download is in flight is kept", async () => {
    const store = useStudyStore.getState();
    await store.switchUser("student-a");
    store.saveAttempt(attempt("graded-during-download"));
    store.hydrateFromServer({
      attempts: [],
      questions: [],
      packs: [],
      sessions: [],
      nextCursor: null,
    } as never);
    expect(useStudyStore.getState().attempts.map((a) => a.id)).toEqual([
      "graded-during-download",
    ]);
  });

  it("PASS: older local attempts wait for the last library page before being dropped", async () => {
    const store = useStudyStore.getState();
    await store.switchUser("student-a");
    store.saveAttempt(attempt("old-local"));
    await useStudyStore.getState().switchUser("student-a");
    store.hydrateFromServer({
      attempts: [attempt("server-page-1")],
      questions: [],
      packs: [],
      sessions: [],
      nextCursor: "page-2",
    } as never);
    expect(useStudyStore.getState().attempts.map((a) => a.id)).toEqual([
      "server-page-1",
      "old-local",
    ]);
    store.hydrateFromServer({
      attempts: [attempt("server-page-2")],
      questions: [],
      packs: [],
      sessions: [],
      nextCursor: null,
    } as never);
    expect(useStudyStore.getState().attempts.map((a) => a.id)).toEqual([
      "server-page-2",
      "server-page-1",
    ]);
  });
});

describe("C4 account switch in another tab", () => {
  it("PASS: a storage marker change refreshes the account shown in this tab", async () => {
    vi.mocked(api.me).mockResolvedValueOnce(meFor("student-a"));
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>
    );
    expect(await screen.findByText("ready:student-a")).toBeInTheDocument();

    vi.mocked(api.me).mockResolvedValueOnce(meFor("student-b"));
    act(() => {
      window.localStorage.setItem(SESSION_USER_KEY, "student-b");
      window.dispatchEvent(new StorageEvent("storage", { key: SESSION_USER_KEY }));
    });
    expect(await screen.findByText("ready:student-b")).toBeInTheDocument();
  });

  it("RED: a stale /api/me reply is applied after the marker changed again", async () => {
    vi.mocked(api.me).mockResolvedValueOnce(meFor("student-a"));
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>
    );
    expect(await screen.findByText("ready:student-a")).toBeInTheDocument();

    const second = deferred<ReturnType<typeof meFor>>();
    const third = deferred<ReturnType<typeof meFor>>();
    vi.mocked(api.me).mockReturnValueOnce(second.promise).mockReturnValueOnce(third.promise);

    // Another tab signs in as B; this tab starts a background check.
    act(() => {
      window.localStorage.setItem(SESSION_USER_KEY, "student-b");
      window.dispatchEvent(new StorageEvent("storage", { key: SESSION_USER_KEY }));
    });
    // Before that reply arrives, another tab switches to C.
    act(() => {
      window.localStorage.setItem(SESSION_USER_KEY, "student-c");
      window.dispatchEvent(new StorageEvent("storage", { key: SESSION_USER_KEY }));
    });
    // The in-flight reply still names B, which is no longer the shared account.
    await act(async () => {
      second.resolve(meFor("student-b"));
      await Promise.resolve();
    });

    expect(screen.queryByText("ready:student-b")).toBeNull();

    await act(async () => {
      third.resolve(meFor("student-c"));
      await Promise.resolve();
    });
    expect(await screen.findByText("ready:student-c")).toBeInTheDocument();
  });
});

describe("C4 auth pages skip the signed-out /api/me probe", () => {
  it.each(["/login", "/signup", "/reset-password"])(
    "does not call /api/me on %s",
    async (path) => {
      mockPathname = path;
      render(
        <SessionProvider>
          <Probe />
        </SessionProvider>
      );
      await act(async () => {
        await Promise.resolve();
      });
      expect(api.me).not.toHaveBeenCalled();
    }
  );

  it("still calls /api/me on other pages", async () => {
    mockPathname = "/";
    vi.mocked(api.me).mockResolvedValueOnce(meFor("student-a"));
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>
    );
    expect(await screen.findByText("ready:student-a")).toBeInTheDocument();
    expect(api.me).toHaveBeenCalledTimes(1);
  });
});
