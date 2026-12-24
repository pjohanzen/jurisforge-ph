"use client";

/** macOS-style segmented control. A radio group, so arrow keys work natively. */
export function Segmented<T extends string | number>({
  legend,
  hideLegend = false,
  name,
  value,
  options,
  onChange,
  disabled = false,
}: {
  legend: string;
  hideLegend?: boolean;
  /** Unique on the page. */
  name: string;
  value: T | null;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="min-w-0 disabled:opacity-60">
      <legend className={hideLegend ? "sr-only" : "text-[13px] font-medium text-ink"}>
        {legend}
      </legend>
      <div
        className={`apple-segmented grid gap-0.5 ${hideLegend ? "" : "mt-1.5"}`}
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label
              key={String(option.value)}
              className={`relative flex min-h-[44px] cursor-pointer items-center justify-center px-2 text-center text-[13px] transition sm:min-h-[34px] ${
                checked
                  ? "apple-segmented-thumb font-semibold text-ink"
                  : "rounded-[7px] font-medium text-ink-secondary hover:text-ink"
              } has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-primary`}
            >
              <input
                type="radio"
                name={name}
                checked={checked}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
