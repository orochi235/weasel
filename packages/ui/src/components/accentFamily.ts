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

/**
 * Whether a tint's CSS reads a name of the accent family. A surface that rescoped its accent from
 * such a tint would read its own accent back, a cycle that leaves both invalid; it keeps the
 * accent it inherited instead.
 */
export function readsAccent(css: string): boolean {
  for (const reference of css.matchAll(/var\(\s*(--[\w-]+)\s*[,)]/gi)) {
    if (FAMILY.has(reference[1])) return true;
  }
  return false;
}
