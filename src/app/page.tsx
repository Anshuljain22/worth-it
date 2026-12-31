export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-between px-5 py-10 sm:px-8">
      <header className="border-b border-dashed border-[var(--hairline)] pb-6">
        <p className="font-[family-name:var(--font-label-family)] text-xs uppercase tracking-[0.2em] text-[var(--muted-ink)]">
          Phase 0 · Foundation
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-label-family)] text-3xl font-bold tracking-tight">
          Verdict
        </h1>
        <p className="mt-2 font-[family-name:var(--font-notes-family)] text-lg text-[var(--muted-ink)]">
          A pocket ledger for things worth repeating—built for ten-second recommendations.
        </p>
      </header>

      <section
        aria-label="Verdict stamp legend"
        className="my-8 rounded-sm border border-[var(--hairline)] bg-[var(--label-receipt-surface)] p-5"
      >
        <p className="font-[family-name:var(--font-label-family)] text-xs uppercase tracking-[0.16em] text-[var(--label-receipt-accent)]">
          Stamp System Ready
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          <li className="flex items-center gap-2.5 border border-[var(--verdict-go)] px-3 py-2 text-sm font-medium text-[var(--verdict-go)]">
            <svg
              aria-hidden="true"
              className="h-4 w-4 shrink-0"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="10" cy="10" r="8" />
              <path d="M6.5 10.2 9 12.7l4.7-5" />
            </svg>
            <span className="font-[family-name:var(--font-label-family)] uppercase tracking-wider">
              Go
            </span>
          </li>
          <li className="flex items-center gap-2.5 border border-[var(--verdict-maybe)] px-3 py-2 text-sm font-medium text-[var(--verdict-maybe)]">
            <svg
              aria-hidden="true"
              className="h-4 w-4 shrink-0"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <polygon points="10,1.5 18.5,10 10,18.5 1.5,10" />
              <path d="M6.8 10.4c.9-1.1 1.7-1.1 2.6 0 .9 1.1 1.7 1.1 2.6 0 .4-.5.8-.8 1.2-.8" />
            </svg>
            <span className="font-[family-name:var(--font-label-family)] uppercase tracking-wider">
              Maybe
            </span>
          </li>
          <li className="flex items-center gap-2.5 border border-[var(--verdict-skip)] px-3 py-2 text-sm font-medium text-[var(--verdict-skip)]">
            <svg
              aria-hidden="true"
              className="h-4 w-4 shrink-0"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <rect x="2.5" y="2.5" width="15" height="15" />
              <path d="M6.5 6.5l7 7M13.5 6.5l-7 7" />
            </svg>
            <span className="font-[family-name:var(--font-label-family)] uppercase tracking-wider">
              Skip
            </span>
          </li>
        </ul>
      </section>

      <footer className="border-t border-dashed border-[var(--hairline)] pt-4 font-[family-name:var(--font-label-family)] text-xs text-[var(--muted-ink)]">
        Local-first notebook · Stored on this device
      </footer>
    </main>
  );
}
