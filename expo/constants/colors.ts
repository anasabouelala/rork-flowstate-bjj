// ACTIVE THEME = "Tatami" BJJ design system: warm espresso surfaces lit by
// championship gold, bone/cream text. Key stays named `dark` so the ~hundreds of
// `Colors.dark.*` call sites need no changes — only the values changed.
export default {
  dark: {
    background: '#14110C', // ink-950 — warm espresso app bg
    surface: '#221D16', // ink-850 — card
    surfaceLight: '#2A241B', // ink-800 — input / chip / hover
    card: '#221D16',
    cardBorder: 'rgba(240,233,216,0.10)', // translucent bone hairline
    text: '#FAF6EC', // bone-100 — strong heading
    textSecondary: '#CFC5AE', // bone-300
    textMuted: '#A1957B', // bone-400
    onAccent: '#1A1306', // text-on-gold (dark text on the gold accent)
    accent: '#E9BC3F', // championship gold (gold-500)
    accentGreen: '#3FB97A', // success
    accentPurple: '#7C4DD6', // purple belt / accent
    accentOrange: '#E8A33D', // amber / gi
    gradient: {
      start: '#F2CE55', // gold-400
      end: '#E9BC3F', // gold-500
    },
    success: '#3FB97A',
    warning: '#E8A33D',
    error: '#E5544B',
    gi: '#E8A33D', // amber
    noGi: '#5B8DEF', // info blue
  },
  belt: {
    white: '#ECE6D6',
    blue: '#2E6FD4',
    purple: '#7C4DD6',
    brown: '#7A4A24',
    black: '#15120E',
  },
  intensity: {
    low: '#3FB97A',
    medium: '#E8A33D',
    high: '#E5544B',
  },
  heatMap: {
    level0: '#3A3225', // empty cell — visibly distinct from the card surface (#221D16)
    level1: '#6B4E1C',
    level2: '#9A731F',
    level3: '#C99A2E',
    level4: '#E9BC3F',
  },
};
