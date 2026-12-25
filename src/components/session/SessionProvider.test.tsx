import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SessionProvider, useSession, type SessionStatus } from "@/components/session/SessionProvider";
import { stubWebStorage } from "@/components/exam/ExamTestStorage";
import { api } from "@/lib/api/client";

let mockPathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => mockPathname }));

vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return { ...actual, api: { ...actual.api, me: vi.fn() } };
});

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

function Probe({ statuses }: { statuses?: SessionStatus[] }) {
  const { status, me } = useSession();
  statuses?.push(status);
  const id = me && "user" in me && me.user ? me.user.id : "none";
  return <p>{`${status}:${id}`}</p>;
}

function Provider({ statuses }: { statuses?: SessionStatus[] }) {
  return (
    <SessionProvider>
      <Probe statuses={statuses} />
    </SessionProvider>
  );
}

beforeEach(() => {
  stubWebStorage();
  vi.clearAllMocks();
  mockPathname = "/";
});

afterEach(cleanup);

describe("SessionProvider foreground probe", () => {
  it("calls /api/me once when mounting on /", async () => {
    vi.mocked(api.me).mockResolvedValueOnce(meFor("student-a"));
    render(<Provider />);
    expect(await screen.findByText("ready:student-a")).toBeInTheDocument();
    expect(api.me).toHaveBeenCalledTimes(1);
  });

  it("does not call /api/me again when the pathname changes between pages", async () => {
    vi.mocked(api.me).mockResolvedValueOnce(meFor("student-a"));
    const { rerender } = render(<Provider />);
    expect(await screen.findByText("ready:student-a")).toBeInTheDocument();
    expect(api.me).toHaveBeenCalledTimes(1);

    mockPathname = "/subjects";
    rerender(<Provider />);
    await act(async () => {
      await Promise.resolve();
    });
    mockPathname = "/history";
    rerender(<Provider />);
    await act(async () => {
      await Promise.resolve();
    });

    expect(api.me).toHaveBeenCalledTimes(1);
    expect(screen.getByText("ready:student-a")).toBeInTheDocument();
  });

  it("skips /api/me on /login and calls it once after leaving for /", async () => {
    vi.mocked(api.me).mockResolvedValueOnce(meFor("student-a"));
    mockPathname = "/login";
    const { rerender } = render(<Provider />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(api.me).not.toHaveBeenCalled();

    mockPathname = "/";
    rerender(<Provider />);
    expect(await screen.findByText("ready:student-a")).toBeInTheDocument();
    expect(api.me).toHaveBeenCalledTimes(1);
  });

  it("does not set the status back to loading on navigation", async () => {
    vi.mocked(api.me).mockResolvedValueOnce(meFor("student-a"));
    const statuses: SessionStatus[] = [];
    const { rerender } = render(<Provider statuses={statuses} />);
    expect(await screen.findByText("ready:student-a")).toBeInTheDocument();

    mockPathname = "/subjects";
    rerender(<Provider statuses={statuses} />);
    await act(async () => {
      await Promise.resolve();
    });
    mockPathname = "/history";
    rerender(<Provider statuses={statuses} />);
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText("ready:student-a")).toBeInTheDocument();
    expect(statuses.slice(1)).not.toContain("loading");
    expect(statuses.slice(1).every((status) => status === "ready")).toBe(true);
  });
});
