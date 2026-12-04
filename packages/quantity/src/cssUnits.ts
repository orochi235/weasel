/** CSS's absolute length units in px, at CSS's fixed 96 px to the inch: what a browser, an SVG's unitless
 *  lengths, and paper sizes given in px all mean. Keys are lowercase, as CSS writes them. */
export const CSS_LENGTH_UNITS = {
  px: 1, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, q: 96 / 101.6, pt: 96 / 72, pc: 16,
} as const satisfies Readonly<Record<string, number>>;
