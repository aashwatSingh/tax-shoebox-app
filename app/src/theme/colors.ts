// Tax Shoebox visual language
// Concept: a careful clerk's notebook. Warm off-white paper, ink-black type,
// a single deep accent the color of an old ledger stamp. Restrained, trustworthy,
// not another mint-green fintech app.

export const colors = {
  // Surfaces
  paper: '#F5F1E8',           // primary background, warm off-white
  paperElevated: '#FBF7EE',   // cards, sheets
  ink: '#0E1414',             // primary text
  inkSoft: '#3A3F3F',         // secondary text
  inkFaint: '#7A7F7A',        // tertiary / placeholder
  rule: '#D9D2C2',            // hairline borders

  // Accent
  stamp: '#8B2E1F',           // ledger-stamp red-brown, used very sparingly
  stampSoft: '#B85A47',

  // Status
  success: '#3F6B3A',
  warning: '#B8801F',
  danger: '#9E2A1F',

  // Dark mode counterparts
  paperDark: '#0E1414',
  paperElevatedDark: '#1A2020',
  inkDark: '#F5F1E8',
  inkSoftDark: '#B5B0A2',
  inkFaintDark: '#7A7F7A',
  ruleDark: '#2A3030',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radii = {
  sm: 4,
  md: 8,
  lg: 14,
  pill: 999,
} as const;

export const type = {
  // System fonts for v1 - swap to a custom serif (e.g. EB Garamond) for headings
  // and a clean sans (e.g. Söhne) for body once we have the asset pipeline.
  display: {
    fontFamily: 'Georgia',
    fontSize: 32,
    fontWeight: '600' as const,
    letterSpacing: -0.5,
  },
  h1: {
    fontFamily: 'Georgia',
    fontSize: 24,
    fontWeight: '600' as const,
    letterSpacing: -0.3,
  },
  h2: {
    fontFamily: 'Georgia',
    fontSize: 18,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
    lineHeight: 24,
  },
  bodySmall: {
    fontSize: 14,
    fontWeight: '400' as const,
    lineHeight: 20,
  },
  label: {
    fontSize: 12,
    fontWeight: '600' as const,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
  },
  mono: {
    fontFamily: 'Courier',
    fontSize: 14,
  },
} as const;
