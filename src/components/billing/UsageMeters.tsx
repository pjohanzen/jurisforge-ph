import type { UsageSnapshot } from "@/lib/contracts/api";
import { USAGE_KIND_LABELS } from "./upgrade-copy";

const KINDS = ["grade", "question", "study_pack"] as const;

/** Today's use of each metered feature against the plan's daily limit. */
export function UsageMeters({
  usage,
  className = "",
}: {
  usage: UsageSnapshot;
  className?: string;
}) {
  return (
    <dl className={`space-y-2.5 ${className}`}>
      {KINDS.map((kind) => {
        const { used, limit } = usage.meters[kind];
        const full = used >= limit;
        return (
          <div key={kind}>
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <dt className="text-ink-secondary">{USAGE_KIND_LABELS[kind]}</dt>
              <dd className="font-mono-tabular font-semibold text-ink">
                {used} / {limit}
              </dd>
            </div>
            <div aria-hidden="true" className="mt-1 h-1.5 overflow-hidden rounded-full bg-track">
              <div
                className={`h-full rounded-full ${full ? "bg-[var(--status-caution)]" : "bg-accent-primary"}`}
                style={{ width: `${Math.min(100, (used / Math.max(1, limit)) * 100)}%` }}
              />
            </div>
          </div>
        );
      })}
    </dl>
  );
}
