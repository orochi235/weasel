import { caselessFamily, familyNamesOf } from '../cssFamily';

/**
 * The document's font loads, as family names. A canvas draws a family whose
 * web font is still loading in a fallback face and reports nothing when the
 * real one lands, so whatever measured through a canvas has to hear it here.
 */

/**
 * The names a family string denotes, as two spellings of one compare: read by the rule the canvas writes it by
 * ({@link familyNamesOf}), and folded by {@link caselessFamily}.
 */
export function familyKeys(family: string): string[] {
  return familyNamesOf(family).map(caselessFamily);
}

/**
 * Call `onLoaded` with the families of each batch of faces `document.fonts`, or a
 * worker's own `self.fonts`, finishes loading. Returns a function that stops it. Does nothing where
 * there is no font set to listen to.
 *
 * A face loaded before it is added to the set is never announced.
 */
export function watchFontLoads(onLoaded: (families: string[]) => void): () => void {
  const fonts = typeof document === 'undefined'
    ? (globalThis as { fonts?: FontFaceSet }).fonts
    : document.fonts;
  if (!fonts?.addEventListener) return () => {};
  const listener = (event: Event): void => {
    const faces = (event as Partial<FontFaceSetLoadEvent>).fontfaces ?? [];
    if (faces.length > 0) onLoaded(faces.map((face) => face.family));
  };
  fonts.addEventListener('loadingdone', listener);
  return () => fonts.removeEventListener('loadingdone', listener);
}
