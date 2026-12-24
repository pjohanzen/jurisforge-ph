import "server-only";
import { z } from "zod";
import { AppHttpError } from "./errors";

/** A malformed id is reported as "not found", so it never reaches the database as a cast error. */
export async function parseUuidParam(context: { params: Promise<{ id: string }> }): Promise<string> {
  const parsed = z.uuid().safeParse((await context.params).id);
  if (!parsed.success) throw new AppHttpError("not_found");
  return parsed.data;
}
