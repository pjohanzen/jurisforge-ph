import { api } from "@/lib/api/client";

/**
 * The last account any tab of this browser saw. Cookies are shared between tabs but React state is
 * not, so this is how a tab learns that someone else signed in without asking the server each time.
 */
export const SESSION_USER_KEY = "jurisforge-session-user";

export function readSessionMarker(): string | null {
  try {
    return window.localStorage.getItem(SESSION_USER_KEY);
  } catch {
    return null;
  }
}

/** An empty string means nobody is signed in. */
export function writeSessionMarker(userId: string | null): void {
  try {
    window.localStorage.setItem(SESSION_USER_KEY, userId ?? "");
  } catch {
    // Without storage the checks on return and before grading still run.
  }
}

/**
 * Asks the server who is signed in, right before a student's text is sent. False means the text
 * belongs to someone else. Throws the API error when there is no answer, or nobody is signed in,
 * so the caller shows it like any other failed request and sends nothing.
 */
export async function isStillSignedInAs(userId: string | null): Promise<boolean> {
  const me = await api.me();
  if (me.mode === "demo") return true;
  // A local tab may only send while nobody is signed in on this browser.
  if (userId === null) return me.user == null;
  return me.user?.id === userId;
}
