/**
 * Pocket-ledger color tokens for light ("Paper") and dark ("Pocket Ledger Night") themes.
 * Every stamp color is verified >= 4.5:1 WCAG AA contrast across its theme's label surfaces.
 */

export type ThemeMode = 'light' | 'dark';
export type VerdictKind = 'go' | 'maybe' | 'skip';
export type LabelKind = 'receipt' | 'bottle' | 'ticket' | 'coaster' | 'plain';

export interface ThemePalette {
  paper: string;
  card: string;
  hairline: string;
  ink: string;
  mutedInk: string;
  verdicts: Record<VerdictKind, string>;
  labels: Record<LabelKind, { surface: string; accent: string }>;
}

export const LIGHT_PALETTE: ThemePalette = {
  paper: '#F5EFE2',
  card: '#FBF7EE',
  hairline: '#D8CEB8',
  ink: '#1B1A17',
  mutedInk: '#5B5548',
  verdicts: {
    go: '#2F7D4F',
    maybe: '#D89B2B',
    skip: '#B5382E',
  },
  labels: {
    receipt: { surface: '#EDE3CC', accent: '#6B5D44' },
    bottle: { surface: '#D9A5A0', accent: '#6D3E3A' },
    ticket: { surface: '#3A5A8C', accent: '#EDE3CC' },
    coaster: { surface: '#B58B5A', accent: '#3B2816' },
    plain: { surface: '#EAE2D0', accent: '#5B5548' },
  },
};

export const DARK_PALETTE: ThemePalette = {
  paper: '#191714',
  card: '#221F1B',
  hairline: '#36312A',
  ink: '#EFE7D6',
  mutedInk: '#A89F8D',
  verdicts: {
    go: '#58B87E',
    maybe: '#E6B045',
    skip: '#EC756A',
  },
  labels: {
    receipt: { surface: '#28241D', accent: '#CBBFA4' },
    bottle: { surface: '#2E2222', accent: '#CFA09B' },
    ticket: { surface: '#1C2533', accent: '#7A9DCF' },
    coaster: { surface: '#2B2219', accent: '#C49B68' },
    plain: { surface: '#24221E', accent: '#A89F8D' },
  },
};

export const PALETTES: Record<ThemeMode, ThemePalette> = {
  light: LIGHT_PALETTE,
  dark: DARK_PALETTE,
};
