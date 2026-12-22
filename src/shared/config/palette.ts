/** Saccada color palette — raw hex values for Canvas rendering */

export const palette = {
  bg: {
    deep: '#090b15',
    mid: '#121525',
    surface: '#1e2337',
  },
  warm: {
    saffron: '#edc991',
    turmeric: '#efb967',
    gold: '#dfbb82',
  },
  cool: {
    teal: '#84d6d8',
    lotus: '#eb91a6',
    indigo: '#a4baff',
  },
  text: {
    bright: '#f6efe3',
    muted: '#b8bed1',
    dim: '#939db8',
  },
  border: '#2d3042',
} as const

/** Bindu color by pattern category */
export const binduColors = {
  saffron: palette.warm.saffron,
  teal: palette.cool.teal,
  lotus: palette.cool.lotus,
  indigo: palette.cool.indigo,
} as const

export type BinduColorToken = keyof typeof binduColors

/** Dark mineral pigments retain a distinct silhouette on warm ivory. */
export const daylightBindu: Record<BinduColorToken, string> = {
  saffron: '#9e380e',
  teal: '#00515b',
  lotus: '#8b244a',
  indigo: '#302977',
}
