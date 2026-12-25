import type { Metadata } from "next";
import Link from "next/link";
import { StudyHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="min-h-screen w-full max-w-full overflow-x-clip bg-canvas text-ink">
      <StudyHeader />
      <div className="pt-10">
        <EmptyState
          title="We couldn't find that page"
          heading="h1"
          mascot="analyzing"
          action={
            <Link
              href="/"
              className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center px-5 text-[13px] font-semibold"
            >
              Go to Overview
            </Link>
          }
        >
          The link may be old, or the essay may have been deleted. Your other work is safe.
        </EmptyState>
      </div>
    </main>
  );
}
