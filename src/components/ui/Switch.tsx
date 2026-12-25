"use client";

import { useId } from "react";

export function Switch({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex min-h-[44px] items-center justify-between gap-4">
      <div className="min-w-0">
        <p id={id} className="text-[13px] font-medium text-ink">
          {label}
        </p>
        {description && <p className="mt-0.5 text-xs text-ink-secondary">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="grid h-11 w-12 shrink-0 place-items-center disabled:opacity-60"
      >
        <span
          className={`relative inline-flex h-6 w-10 items-center rounded-full transition-colors duration-200 ${
            checked ? "bg-accent-primary" : "bg-track"
          }`}
        >
          <span
            className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
              checked ? "translate-x-5" : "translate-x-1"
            }`}
          />
        </span>
      </button>
    </div>
  );
}
