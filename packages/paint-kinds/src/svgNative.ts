/**
 * Which paints SVG draws with its own elements, and which only through
 * weasel's namespace with a fallback.
 */
import { isTileKind } from '@weasel-js/paint';
import { getPaintKind } from './paintKinds';

/** Whether SVG has its own paint server for paint kind `kind`: solids, the
 *  linear and radial gradients, tiles, and images. Any other kind, `texture`
 *  included, is written in weasel's namespace with a fallback color, which
 *  other renderers paint flat — and so is an override of a native kind that
 *  writes its own `toSvg`, since that markup is the override's, not SVG's. */
export function nativeSvgKind(kind: string): boolean {
  const named = kind === 'solid' || kind === 'linear-gradient' || kind === 'radial-gradient' || kind === 'image' || isTileKind(kind);
  return named && getPaintKind(kind)?.toSvg === undefined;
}

/** Whether a gradient interpolating through `space` blends the same in every
 *  SVG renderer — only sRGB, the default, and there only between stops of one
 *  opacity or one color, since SVG blends the two apart and the kit weighs a
 *  color by its alpha. A perceptual space still exports, but renderers other
 *  than weasel blend it in sRGB. */
export function nativeSvgSpace(space: string | null | undefined): boolean {
  return !space || space === 'rgb';
}
