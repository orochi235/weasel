/** The tokens a theme sets scrollbars with. A theme defining neither leaves scrollbars to the platform. */
export const SCROLLBAR_TOKENS = ['scrollbar-color', 'scrollbar-width'] as const;

/** Whether a theme with these token names styles its scrollbars. */
export const stylesScrollbars = (names: Iterable<string>): boolean =>
  [...names].some((n) => (SCROLLBAR_TOKENS as readonly string[]).includes(n));

/**
 * The declaration a theme root takes so `scrollbar-color` follows its token. The property inherits, so each
 * element that changes the token declares it again, or its subtree would inherit the value resolved above it.
 */
const SCROLLBAR_COLOR_DECL = 'scrollbar-color: var(--wzl-scrollbar-color, auto);';
/** `scrollbar-width` does not inherit, so every element that may scroll takes this. */
const SCROLLBAR_WIDTH_DECL = 'scrollbar-width: var(--wzl-scrollbar-width, auto);';

/**
 * The rules a runtime sheet puts a held theme's scrollbar tokens to work with, for the elements `selector`
 * matches: the color on the themed root, the width on it and every descendant. At no specificity, as
 * {@link scrollbarRules}, so a consumer's class wins; and kept to themed elements, since an adopted sheet comes
 * after the page's own and an unscoped `:where(*)` would beat a page's `* { scrollbar-width }`. Written where
 * `tokens.css` cannot reach, such as a shadow root.
 */
export function themedScrollbarRules(selector: string): string[] {
  return [`:where(${selector}) { ${SCROLLBAR_COLOR_DECL} }`, `:where(${selector}, ${selector} *) { ${SCROLLBAR_WIDTH_DECL} }`];
}

/**
 * The rules putting a sheet's scrollbar tokens to work, at no specificity so any class of a consumer's wins.
 * `scrollbar-color` goes on every element that can change the token: `:root`, a theme root, and an element choosing
 * any of `axes`. `scrollbar-width` does not inherit, so it goes on every element.
 */
export function scrollbarRules(axes: Iterable<string>): string[] {
  const roots = [':root', '[data-wzl-theme]', ...[...new Set(axes)].map((a) => `[data-wzl-${a}]`)];
  return [
    `:where(${roots.join(', ')}) {`,
    `  ${SCROLLBAR_COLOR_DECL}`,
    '}',
    '',
    ':where(*) {',
    `  ${SCROLLBAR_WIDTH_DECL}`,
    '}',
    '',
  ];
}
