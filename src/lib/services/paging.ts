import "server-only";
import { z } from "zod";
import { AppHttpError } from "@/lib/http/errors";

/** The last row already sent. The id breaks ties between rows saved at the same instant. */
const positionSchema = z.object({ at: z.iso.datetime({ offset: true }), id: z.uuid() }).strict();
export type PagePosition = z.output<typeof positionSchema>;

/** Where each list continues. Null means that list has been sent in full. */
const cursorSchema = z
  .object({ essays: positionSchema.nullable(), sessions: positionSchema.nullable() })
  .strict()
  .refine((cursor) => cursor.essays || cursor.sessions);
export type LibraryCursor = z.output<typeof cursorSchema>;

export function encodeCursor(cursor: LibraryCursor): string | null {
  if (!cursor.essays && !cursor.sessions) return null;
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

/** Strict, because the values go into a PostgREST filter. */
export function decodeCursor(raw: string): LibraryCursor {
  try {
    return cursorSchema.parse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
  } catch {
    throw new AppHttpError("invalid_request", "That page link is not valid. Reload and try again.");
  }
}

/** PostgREST filter for rows after `position`, ordered by created_at then id, newest first. */
export const olderThan = ({ at, id }: PagePosition) =>
  `created_at.lt."${at}",and(created_at.eq."${at}",id.lt.${id})`;

/** Takes one row more than the page holds, which shows whether another page exists. */
export function splitPage<T extends { id: string; created_at: string }>(rows: T[], size: number) {
  const page = rows.slice(0, size);
  const last = page.at(-1);
  const next: PagePosition | null = rows.length > size && last ? { at: last.created_at, id: last.id } : null;
  return { rows: page, next };
}
