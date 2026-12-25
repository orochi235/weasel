/**
 * The accent family a tinted surface hands its controls, every name derived from `accent` alone. Derived
 * against fg, so the family lightens in a dark mode and darkens in a light one, as the theme's own
 * accent steps do. No name reads another of the family: under a stance with no accent of its own,
 * each one is invalid by itself and falls back to the accent it inherited.
 */
export function accentFamilyFor(accent: string): ReadonlyArray<readonly [name: string, value: string]> {
  const strong = `color-mix(in oklab, ${accent} 70%, var(--wzl-fg))`;
  return [
    ['--wzl-accent', accent],
    ['--wzl-accent-base', accent],
    ['--wzl-accent-strong', strong],
    ['--wzl-accent-soft', `color-mix(in oklab, ${accent} 45%, var(--wzl-surface))`],
    ['--wzl-accent-hover', strong],
    ['--wzl-accent-fg', strong],
    ['--wzl-focus-ring', strong],
  ];
}

const FAMILY = new Set(accentFamilyFor('').map(([name]) => name));

/** A CSS comment, which the value reads as whitespace. */
const COMMENT = /\/\*[\s\S]*?(?:\*\/|$)/g;
/** A whole custom-property name: `--` and identifier characters, not the tail of a longer identifier. */
const CUSTOM_PROPERTY = /(?<![\w\u0080-\uffff-])--[\w\u0080-\uffff-]+/g;

/**
 * Whether a tint's CSS reads a name of the accent family. A surface that rescoped its accent from
 * such a tint would read its own accent back, a cycle that leaves both invalid; it keeps the
 * accent it inherited instead. A family name takes effect in a color value only as a custom-property reference,
 * so every whole custom-property name outside a comment counts, wherever it stands: in `var()`, past spaces or
 * comments, or in a fallback.
 */
export function readsAccent(css: string): boolean {
  for (const [name] of css.replace(COMMENT, ' ').matchAll(CUSTOM_PROPERTY)) {
    if (FAMILY.has(name)) return true;
  }
  return false;
}
