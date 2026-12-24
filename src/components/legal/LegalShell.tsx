import Link from "next/link";
import { ArrowLeft, Scale } from "lucide-react";

export function getSupportEmail(): string | null {
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();
  return email ? email : null;
}

export function LegalShell({
  eyebrow,
  title,
  lastUpdated,
  alternateHref,
  alternateLabel,
  children,
}: {
  eyebrow: string;
  title: string;
  lastUpdated: string;
  alternateHref: string;
  alternateLabel: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen w-full max-w-full overflow-x-clip bg-canvas text-ink">
      <header className="border-b border-border-default bg-surface">
        <div className="mx-auto flex h-14 w-full max-w-[760px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex min-w-0 items-center gap-2">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-accent-primary text-white shadow-sm">
              <Scale size={16} strokeWidth={2} />
            </span>
            <span className="whitespace-nowrap text-[15px] font-semibold tracking-[-0.02em] text-ink">
              JurisForge{" "}
              <span className="font-mono text-xs font-medium text-ink-muted">
                PH
              </span>
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink sm:min-h-0"
          >
            <ArrowLeft size={13} />
            Back to workbench
          </Link>
        </div>
      </header>

      <article className="mx-auto w-full max-w-[760px] px-4 py-8 sm:px-6 sm:py-10">
        <header className="border-b border-border-default pb-5">
          <p className="text-xs font-semibold text-accent-primary">{eyebrow}</p>
          <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-[-0.025em] text-ink">
            {title}
          </h1>
          <p className="mt-2 text-xs text-ink-muted">
            Last updated: {lastUpdated}
          </p>
        </header>

        <div className="mt-7 space-y-7 text-[14px] leading-relaxed text-ink-secondary">
          {children}
        </div>

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border-default pt-5 text-xs text-ink-muted">
          <Link
            href={alternateHref}
            className="font-medium text-accent-primary hover:underline"
          >
            Read {alternateLabel}
          </Link>
          <Link href="/login" className="hover:text-ink hover:underline">
            Sign in
          </Link>
        </footer>
      </article>
    </main>
  );
}
