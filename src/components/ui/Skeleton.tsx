/** Loading placeholder block. Size it with className to match what replaces it. */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[10px] bg-track motion-reduce:animate-none ${className}`}
    />
  );
}

/** Wraps skeletons so assistive tech hears one "loading" message instead of nothing. */
export function SkeletonGroup({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
