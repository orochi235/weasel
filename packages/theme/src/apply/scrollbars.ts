/**
 * The tokens a theme sets scrollbars with, each put to work on its own: a theme defining neither leaves scrollbars
 * to the platform, and one defining only one leaves the other property to whatever it would be without the theme.
 */
export const SCROLLBAR_TOKENS = ['scrollbar-color', 'scrollbar-width'] as const;

/** One of {@link SCROLLBAR_TOKENS}. */
export type ScrollbarToken = (typeof SCROLLBAR_TOKENS)[number];

/** Which scrollbar tokens are among these token names, in {@link SCROLLBAR_TOKENS} order. */
export function scrollbarTokensOf(names: Iterable<string>): ScrollbarToken[] {
  const seen = new Set(names);
  return SCROLLBAR_TOKENS.filter((t) => seen.has(t));
}

/**
 * The declaration a theme root takes so `scrollbar-color` follows its token. The property inherits, so each
 * element that changes the token declares it again, or its subtree would inherit the value resolved above it.
 */
const SCROLLBAR_COLOR_DECL = 'scrollbar-color: var(--wzl-scrollbar-color, auto);';
/** `scrollbar-width` does not inherit, so every element that may scroll takes this. */
const SCROLLBAR_WIDTH_DECL = 'scrollbar-width: var(--wzl-scrollbar-width, auto);';

/**
 * The rules a runtime sheet puts a held theme's scrollbar `tokens` to work with, for the elements `selector`
 * matches: the color on the themed root, the width on it and every descendant, each only where its token is declared. At no specificity, as
 * {@link scrollbarRules}, so a consumer's class wins; and kept to themed elements, since an adopted sheet comes
 * after the page's own and an unscoped `:where(*)` would beat a page's `* { scrollbar-width }`. Written where
 * `tokens.css` cannot reach, such as a shadow root.
 */
export function themedScrollbarRules(selector: string, tokens: readonly ScrollbarToken[]): string[] {
  return [
    ...(tokens.includes('scrollbar-color') ? [`:where(${selector}) { ${SCROLLBAR_COLOR_DECL} }`] : []),
    ...(tokens.includes('scrollbar-width') ? [`:where(${selector}, ${selector} *) { ${SCROLLBAR_WIDTH_DECL} }`] : []),
  ];
}

/**
 * The rules putting a sheet's scrollbar `tokens` to work, each only where some theme declares its token, at no
 * specificity so any class of a consumer's wins. `scrollbar-color` goes on every element that can change the token:
 * `:root`, a theme root, and an element choosing any of `axes`. `scrollbar-width` does not inherit, so it goes on
 * every element.
 */
export function scrollbarRules(axes: Iterable<string>, tokens: readonly ScrollbarToken[]): string[] {
  const roots = [':root', '[data-wzl-theme]', ...[...new Set(axes)].map((a) => `[data-wzl-${a}]`)];
  return [
    ...(tokens.includes('scrollbar-color') ? [`:where(${roots.join(', ')}) {`, `  ${SCROLLBAR_COLOR_DECL}`, '}', ''] : []),
    ...(tokens.includes('scrollbar-width') ? [':where(*) {', `  ${SCROLLBAR_WIDTH_DECL}`, '}', ''] : []),
  ];
}
