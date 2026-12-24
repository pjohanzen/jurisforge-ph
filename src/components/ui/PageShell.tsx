import { StudyHeader } from "@/components/AppShell";

/** Standard signed-in page frame: sticky header, 1320px column, bottom-nav clearance. */
export function PageShell({
  eyebrow,
  title,
  description,
  actions,
  children,
  width = "wide",
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  /** "reading" is for single-column pages such as Settings and the legal pages. */
  width?: "wide" | "reading";
}) {
  return (
    <main className="min-h-screen w-full max-w-full overflow-x-clip bg-canvas text-ink">
      <StudyHeader />
      <div
        className={`mx-auto px-4 pb-24 pt-6 sm:px-6 md:pb-12 md:pt-7 ${
          width === "wide" ? "max-w-[1320px] lg:px-8" : "max-w-[760px]"
        }`}
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-accent-primary">{eyebrow}</p>
            <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-[-0.025em] text-ink">
              {title}
            </h1>
            {description && (
              <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-secondary">
                {description}
              </p>
            )}
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
