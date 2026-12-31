import { describe, expect, it } from 'vitest';
import { DARK_PALETTE, LIGHT_PALETTE, type ThemePalette } from './tokens';

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((offset) => {
    const c = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function collectHexes(palette: ThemePalette): string[] {
  return [
    palette.paper,
    palette.card,
    palette.hairline,
    palette.ink,
    palette.mutedInk,
    ...Object.values(palette.verdicts),
    ...Object.values(palette.labels).flatMap((l) => [l.surface, l.accent]),
  ];
}

describe('design tokens', () => {
  it('uses valid 6-digit hex values across light and dark palettes', () => {
    const hexPattern = /^#[0-9A-F]{6}$/i;
    for (const hex of [...collectHexes(LIGHT_PALETTE), ...collectHexes(DARK_PALETTE)]) {
      expect(hex).toMatch(hexPattern);
    }
  });

  it('maintains WCAG AA contrast (>= 4.5:1) for light mode ink on paper and card', () => {
    expect(contrastRatio(LIGHT_PALETTE.ink, LIGHT_PALETTE.paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(LIGHT_PALETTE.ink, LIGHT_PALETTE.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(LIGHT_PALETTE.mutedInk, LIGHT_PALETTE.paper)).toBeGreaterThanOrEqual(4.5);
  });

  it('maintains WCAG AA contrast (>= 4.5:1) for dark mode ink and stamps across all surfaces', () => {
    const surfaces = [
      DARK_PALETTE.paper,
      DARK_PALETTE.card,
      ...Object.values(DARK_PALETTE.labels).map((l) => l.surface),
    ];
    const foregrounds = [
      DARK_PALETTE.ink,
      DARK_PALETTE.mutedInk,
      ...Object.values(DARK_PALETTE.verdicts),
    ];

    for (const surface of surfaces) {
      for (const fg of foregrounds) {
        expect(contrastRatio(fg, surface)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
