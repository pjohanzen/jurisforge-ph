import Link from "next/link";
import { ArrowLeft, Scale } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-[100dvh] w-full max-w-full flex-col items-center justify-center overflow-x-clip bg-canvas px-4 py-12 text-ink">
      <div className="apple-card w-full max-w-[440px] p-6 text-center sm:p-8">
        <div className="mx-auto grid h-11 w-11 place-items-center rounded-[12px] bg-accent-soft text-accent-primary">
          <Scale size={20} strokeWidth={2} />
        </div>
        <p className="mt-4 font-mono text-xs font-semibold text-ink-muted">
          404
        </p>
        <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-ink">
          Page not found
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink-secondary">
          The page you asked for does not exist or may have moved.
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link
            href="/"
            className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 px-4 text-[13px] font-semibold sm:h-10 sm:min-h-0"
          >
            <ArrowLeft size={14} />
            Back to overview
          </Link>
          <Link
            href="/subjects"
            className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-4 text-[13px] font-medium text-ink sm:h-10 sm:min-h-0"
          >
            Browse subjects
          </Link>
        </div>
      </div>
    </main>
  );
}
