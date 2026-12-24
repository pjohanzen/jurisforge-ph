"use client";

/** Last resort when the root layout itself fails, so it cannot rely on the app's styles. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "20vh 24px", textAlign: "center" }}>
        <h1 style={{ fontSize: 20 }}>JurisForge PH could not start</h1>
        <p>Your drafts and saved essays are not affected.</p>
        <button type="button" onClick={reset} style={{ minHeight: 44, padding: "0 20px", fontSize: 16 }}>
          Try again
        </button>
      </body>
    </html>
  );
}
