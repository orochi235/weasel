import { useEffect } from 'react';
import { fontFamilies, isGenericFamily, registerCanvasFont } from '@weasel-js/font';
import { useThemeOptional } from '@weasel-js/theme/react';

/** The theme's UI face, enrolled as a canvas font so a HUD can set its text in it (`useHud(ref, { font })`); the
 *  baked `sans-serif` where the theme names none. */
export function useThemeUiFont(): string {
  const family = uiFontFamily(useThemeOptional()?.resolved['--wzl-font-ui']);
  useEffect(() => (isGenericFamily(family) ? undefined : registerCanvasFont(family)), [family]);
  return family;
}

/** The first family of the CSS family list `stack`, unquoted; `sans-serif` for none, or for one a function such as
 *  `var()` computes, which only a browser resolves. */
export function uiFontFamily(stack: string | undefined): string {
  const head = stack === undefined ? undefined : fontFamilies(stack)[0];
  return !head || /^[\w-]+\(/.test(head) ? 'sans-serif' : head;
}
