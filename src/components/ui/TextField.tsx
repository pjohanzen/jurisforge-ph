import { useId } from "react";

type InputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "id" | "className">;

/** Labelled text input with hint and error text wired up for assistive tech. */
export function TextField({
  label,
  hint,
  error,
  trailing,
  ...input
}: InputProps & {
  label: string;
  hint?: string;
  error?: string | null;
  /** Control placed inside the field on the right, e.g. show password. */
  trailing?: React.ReactNode;
}) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="text-[13px] font-medium text-ink">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          {...input}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={`h-11 w-full rounded-[10px] border bg-subtle px-3 text-base text-ink placeholder:text-ink-muted focus:border-accent-primary focus:outline-none disabled:opacity-60 sm:h-10 sm:text-[13.5px] ${
            trailing ? "pr-12" : ""
          } ${error ? "border-[var(--status-alert)]" : "border-border-default"}`}
        />
        {trailing && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-1">{trailing}</div>
        )}
      </div>
      {message && (
        <p
          id={messageId}
          className={`mt-1.5 text-xs ${error ? "text-status-alert" : "text-ink-muted"}`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
