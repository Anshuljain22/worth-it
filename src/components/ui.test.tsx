// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { EntryRecord, ItemRecord } from '@/lib/schemas/notebook';
import { CategoryLabel } from './CategoryLabel';
import { VerdictStamp } from './VerdictStamp';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('VerdictStamp and CategoryLabel UI', () => {
  it('renders verdict text alongside SVG shape and numeric score without star ratings', () => {
    const { container } = render(<VerdictStamp verdict="go" score={9} />);
    expect(screen.getByText('Go')).toBeInTheDocument();
    expect(screen.getByText('9/10')).toBeInTheDocument();
    expect(container.querySelector('svg')).not.toBeNull();
    expect(container.textContent).not.toContain('★');
  });

  it('renders want_to_try badge with recommender attribution', () => {
    render(<VerdictStamp verdict={null} status="want_to_try" recommendedBy="Asha" />);
    expect(screen.getByText('Want to try')).toBeInTheDocument();
    expect(screen.getByText(/by Asha/)).toBeInTheDocument();
  });

  it('renders receipt category label with order again and skip dishes', () => {
    const item: ItemRecord = {
      id: 'item-1',
      collectionId: 'builtin-restaurants',
      name: 'Zaika Kitchen',
      normalizedName: 'zaika kitchen',
      area: 'Koramangala',
      coordinates: null,
      status: 'tried',
      recommendedBy: '',
      recommendedNote: '',
      manualVerdictOverride: null,
      overallVerdict: 'go',
      overallScore: 9,
      attributes: {},
      tags: ['family'],
      isSample: false,
      createdAt: '2026-12-20T00:00:00.000Z',
      updatedAt: '2026-12-20T00:00:00.000Z',
      deletedAt: null,
    };

    const entry: EntryRecord = {
      id: 'entry-1',
      itemId: 'item-1',
      visitedAt: '2026-12-20T12:00:00.000Z',
      verdict: 'go',
      reason: 'Rich butter chicken',
      score: 9,
      pricePaid: { amount: 600, currency: 'INR', coverage: 'for two' },
      whoWith: 'Family',
      notes: '',
      subItems: [
        { id: 'd1', name: 'Butter Chicken', verdict: 'order_again', note: '' },
        { id: 'd2', name: 'Garlic Naan', verdict: 'skip', note: '' },
      ],
      photos: [],
      tags: ['family'],
      isSample: false,
      createdAt: '2026-12-20T12:00:00.000Z',
      updatedAt: '2026-12-20T12:00:00.000Z',
      deletedAt: null,
    };

    render(
      <CategoryLabel
        item={item}
        labelKind="receipt"
        collectionName="Restaurants"
        latestEntry={entry}
      />,
    );

    expect(screen.getByText('Zaika Kitchen')).toBeInTheDocument();
    expect(screen.getByText(/ORDER AGAIN: Butter Chicken/)).toBeInTheDocument();
    expect(screen.getByText(/SKIP: Garlic Naan/)).toBeInTheDocument();
    expect(screen.getByText('₹600 for two')).toBeInTheDocument();
  });
});
