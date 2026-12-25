"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, Trash2 } from "lucide-react";
import { useAppFeedback } from "@/components/AppShell";
import {
  deleteOtherVersion,
  getOtherVersionsKey,
  loadOtherVersions,
  type OtherVersion,
} from "@/components/exam/draft-storage";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";

/** Versions set aside because two tabs or devices changed the same answer. */
export function useOtherVersions(userId: string | null, targetId: string) {
  const [versions, setVersions] = useState(() => loadOtherVersions(userId, targetId));

  const reload = useCallback(
    () => setVersions(loadOtherVersions(userId, targetId)),
    [userId, targetId]
  );

  useEffect(() => {
    const key = getOtherVersionsKey(userId, targetId);
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === key) reload();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", reload);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", reload);
    };
  }, [userId, targetId, reload]);

  const remove = useCallback(
    (versionId: string) => {
      deleteOtherVersion(userId, targetId, versionId);
      reload();
    },
    [userId, targetId, reload]
  );

  return { versions, reload, remove };
}

const buttonClass =
  "apple-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3 text-xs font-semibold sm:min-h-[34px]";

const savedTime = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) return "at an unknown time";
  return `${date.toLocaleString("en-PH", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })} Manila time`;
};

/** Says that another version exists, and lets the student read, copy or delete it. */
export function OtherVersionsNotice({
  versions,
  onDelete,
  questionLabel,
}: {
  versions: OtherVersion[];
  onDelete: (versionId: string) => void;
  /** Names the question in a booklet, e.g. "Q2". */
  questionLabel?: (questionId: string) => string;
}) {
  const { notify } = useAppFeedback();
  const [open, setOpen] = useState(false);
  if (versions.length === 0) return null;

  const label = (version: OtherVersion) =>
    version.questionId && questionLabel ? questionLabel(version.questionId) : "";
  const named = [...new Set(versions.map(label).filter(Boolean))].join(", ");

  function copy(version: OtherVersion) {
    const text = [version.answer, version.scratchpad && `Notes:\n${version.scratchpad}`]
      .filter(Boolean)
      .join("\n\n");
    const failed = () => notify("Could not copy. Select the text and copy it.", { tone: "info" });
    if (!navigator.clipboard) return failed();
    navigator.clipboard.writeText(text).then(() => notify("Copied the other version"), failed);
  }

  return (
    <>
      <Notice
        tone="caution"
        title={named ? `${named}: another version was kept` : "Another version of this answer was kept"}
        action={
          <button type="button" onClick={() => setOpen(true)} className={buttonClass}>
            See the other version
          </button>
        }
      >
        The same answer was changed in two places. The editor shows this tab&apos;s text. The other
        text is saved on this device.
      </Notice>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Other versions"
        description="Copy what you need into your answer. Nothing is removed until you delete it."
      >
        <ul className="divide-y divide-border-default">
          {versions.map((version) => (
            <li key={version.id} className="py-4 first:pt-0 last:pb-0">
              <p className="text-xs font-semibold text-ink">
                {[label(version), `Saved ${savedTime(version.savedAt)}`].filter(Boolean).join(" · ")}
              </p>
              <div
                role="region"
                aria-label="Text of the other version"
                tabIndex={0}
                className="serif mt-2 max-h-[40dvh] overflow-y-auto whitespace-pre-wrap break-words text-base leading-relaxed text-ink"
              >
                {version.answer || "This version has no answer text."}
                {version.scratchpad && (
                  <p className="mt-3 text-ink-secondary">
                    <span className="font-semibold">Notes:</span> {version.scratchpad}
                  </p>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => copy(version)} className={buttonClass}>
                  <Copy size={13} aria-hidden="true" /> Copy this version
                </button>
                <button type="button" onClick={() => onDelete(version.id)} className={buttonClass}>
                  <Trash2 size={13} aria-hidden="true" /> Delete this version
                </button>
              </div>
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}
