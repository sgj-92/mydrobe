/**
 * my'drobe design tokens. Same structure as aCcountable's (so the shared UI kit works
 * unchanged), with my'drobe's own palette: denim indigo with a swing-tag red accent.
 *
 *   accent     – fills (primary buttons, selected chips). Always pair with onAccent (white).
 *   accentLine – focus rings, progress bars (≥ 3:1 on surface).
 *   accentText – links, text buttons, active tab (≥ 4.5:1 on surface).
 *   denim      – the brand colour: header band, wordmark, owner badges' default.
 */
const base = {
  dark: {
    bg: '#0D1220',
    surface: '#161D31',
    raised: '#1F2840',
    pressed: '#28324D',
    line: '#28324D',
    track: '#28324D',
    text: '#EEF1F8',
    text2: '#A3ACC6',
    text3: '#8790AB',
    accent: '#D63B23',
    accentPressed: '#BC311B',
    onAccent: '#FFFFFF',
    accentLine: '#FF6A50',
    accentText: '#FF8C75',
    accentBg: 'rgba(232,69,44,0.18)',
    denim: '#2C3F6E',
    onDenim: '#FFFFFF',
    stitch: '#E7B35A',
    alert: '#FF6359',
    alertPressed: '#E9534A',
    onAlert: '#1A0705',
    warn: '#FFB547',
    good: '#4ADE80',
    goodBg: 'rgba(74,222,128,0.13)',
    warnBg: 'rgba(255,181,71,0.14)',
    alertBg: 'rgba(255,99,89,0.14)',
    thumb: '#3A4566',
    photoBg: '#1F2840',
    e1: 'none',
    e2: '0px 8px 24px rgba(0,0,0,0.35)',
  },
  light: {
    bg: '#F3F5FA',
    surface: '#FFFFFF',
    raised: '#E8ECF5',
    pressed: '#DCE2EE',
    line: '#DDE2EE',
    track: '#E1E6F0',
    text: '#151B2E',
    text2: '#545D78',
    text3: '#6A7390',
    accent: '#D63B23',
    accentPressed: '#BC311B',
    onAccent: '#FFFFFF',
    accentLine: '#D63B23',
    accentText: '#B8301A',
    accentBg: '#FCE8E4',
    denim: '#1D2B4F',
    onDenim: '#FFFFFF',
    stitch: '#E7B35A',
    alert: '#CC2E26',
    alertPressed: '#B2271F',
    onAlert: '#FFFFFF',
    warn: '#A35A00',
    good: '#1E7F3C',
    goodBg: '#E3F4E8',
    warnBg: '#FBEDDD',
    alertBg: '#FBE7E5',
    thumb: '#FFFFFF',
    photoBg: '#E8ECF5',
    e1: '0px 1px 3px rgba(21,27,46,0.08)',
    e2: '0px 8px 24px rgba(21,27,46,0.14)',
  },
} as const;

type BasePalette = { [K in keyof typeof base.dark]: string };

/** Names the shared UI kit (from aCcountable) still uses. */
function withAliases(p: BasePalette) {
  return { ...p, training: p.denim, trainingBg: p.raised };
}

export const Colors = { dark: withAliases(base.dark), light: withAliases(base.light) };

export type Palette = ReturnType<typeof withAliases>;
export type ThemeMode = 'dark' | 'light' | 'system';

/** 4 pt base. Screen gutter 16, card padding 16, gap between cards 12. */
export const Spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 40 } as const;

/** Bars 3 · badges 10 · inputs 14 · big buttons 18 · cards 20–22 · hero 24 · pill. */
export const Radius = { xs: 3, sm: 10, md: 14, lg: 18, card: 22, hero: 24, pill: 999 } as const;

export const Fonts = {
  numBold: 'Archivo_700Bold',
  numHeavy: 'Archivo_800ExtraBold',
} as const;

/** Words: SF Pro (system). Numbers and the wordmark: Archivo. */
export const Type = {
  numDisplay: { fontFamily: Fonts.numHeavy, fontSize: 96, lineHeight: 100, letterSpacing: -3.5 },
  numHero: { fontFamily: Fonts.numHeavy, fontSize: 52, lineHeight: 56, letterSpacing: -1.5 },
  numXL: { fontFamily: Fonts.numHeavy, fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  numL: { fontFamily: Fonts.numHeavy, fontSize: 28, lineHeight: 32, letterSpacing: -0.5 },
  numM: { fontFamily: Fonts.numHeavy, fontSize: 22, lineHeight: 26 },
  numS: { fontFamily: Fonts.numBold, fontSize: 17, lineHeight: 22 },
  numXS: { fontFamily: Fonts.numBold, fontSize: 15, lineHeight: 20 },
  numXXS: { fontFamily: Fonts.numBold, fontSize: 13, lineHeight: 18 },
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: -0.4 },
  title: { fontSize: 20, lineHeight: 25, fontWeight: '700' },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  overline: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
} as const;
