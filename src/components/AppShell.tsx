'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { useNotebook } from './NotebookProvider';

const NAV_LINKS = [
  { href: '/', label: 'Ledger' },
  { href: '/answer', label: 'Answer' },
  { href: '/parse', label: 'Paste Note' },
  { href: '/settings', label: 'Settings' },
];

function PrimaryNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary" className="flex flex-wrap items-center gap-1 sm:gap-2">
      {NAV_LINKS.map((link) => {
        const active =
          link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className={`min-h-[40px] inline-flex items-center px-2.5 font-label text-xs uppercase tracking-wider ${
              active
                ? 'border-b-2 border-[var(--ink)] font-bold text-[var(--ink)]'
                : 'text-[var(--muted-ink)] hover:text-[var(--ink)]'
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

function PrimaryNavFallback() {
  return (
    <nav aria-label="Primary" className="flex flex-wrap items-center gap-1 sm:gap-2">
      {NAV_LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="min-h-[40px] inline-flex items-center px-2.5 font-label text-xs uppercase tracking-wider text-[var(--muted-ink)] hover:text-[var(--ink)]"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { settings, syncStatus, updateTheme } = useNotebook();

  const cycleTheme = () => {
    const next =
      settings.theme === 'light' ? 'dark' : settings.theme === 'dark' ? 'system' : 'light';
    void updateTheme(next);
  };

  const syncLabel =
    syncStatus === 'syncing'
      ? 'Syncing'
      : syncStatus === 'synced'
        ? 'Synced'
        : syncStatus === 'error'
          ? 'Sync error'
          : syncStatus === 'signed_out'
            ? 'Sync off'
            : null;

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)]">
      <header className="border-b border-dashed border-[var(--hairline)] bg-[var(--paper)]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-5">
            <Link
              href="/"
              className="font-label text-xl font-bold tracking-tight text-[var(--ink)]"
            >
              Worth It
            </Link>

            <Suspense fallback={<PrimaryNavFallback />}>
              <PrimaryNav />
            </Suspense>
          </div>

          <div className="flex items-center gap-2">
            {syncLabel ? (
              <Link
                href="/settings#sync"
                className="min-h-[40px] inline-flex items-center border border-[var(--hairline)] bg-[var(--card)] px-2.5 py-1.5 font-label text-xs uppercase tracking-wider text-[var(--muted-ink)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
              >
                {syncLabel}
              </Link>
            ) : null}

            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`Theme: ${settings.theme}`}
              className="min-h-[40px] border border-[var(--hairline)] bg-[var(--card)] px-2.5 py-1.5 font-label text-xs uppercase tracking-wider text-[var(--muted-ink)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
            >
              {settings.theme}
            </button>

            <Link
              href="/add"
              className="min-h-[40px] inline-flex items-center border-2 border-[var(--ink)] bg-[var(--ink)] px-3.5 py-1.5 font-label text-xs font-bold uppercase tracking-wider text-[var(--paper)] hover:opacity-90"
            >
              + Log Entry
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
