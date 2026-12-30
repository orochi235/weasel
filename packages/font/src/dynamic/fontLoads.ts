import { caselessFamily, familyNamesOf, fontFamilies } from '../cssFamily';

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
 * The keys a loaded face's `family` matches by. A `FontFace` family is a CSS family-name descriptor, so a browser
 * that keeps the spelling it was given (`A\26 B`) still means the name CSS reads (`A&B`); and one handed a bare
 * string keeps it as written. Both readings count, since refreshing a face that did not change only measures it
 * again.
 */
export function loadedFamilyKeys(family: string): string[] {
  const css = fontFamilies(family);
  return [...new Set([caselessFamily(family), ...familyKeys(family),
    ...(css.length === 1 ? [caselessFamily(css[0]!)] : []),
  ])];
}

/**
 * Call `onLoaded` with the {@link loadedFamilyKeys} of faces `document.fonts`, or a
 * worker's own `self.fonts`, finishes loading. Returns a function that stops it. Does nothing where
 * there is no font set to listen to.
 *
 * A face loaded before it is added to the set is never announced.
 */
export function watchFontLoads(onLoaded: (keys: Set<string>) => void): () => void {
  const fonts = typeof document === 'undefined'
    ? (globalThis as { fonts?: FontFaceSet }).fonts
    : document.fonts;
  if (!fonts?.addEventListener) return () => {};
  const watched = new WeakSet<FontFace>();
  const refreshed = new WeakSet<FontFace>();
  let active = true;

  function notify(faces: readonly FontFace[]): void {
    const keys = new Set<string>();
    for (const face of faces) {
      if (refreshed.has(face)) continue;
      refreshed.add(face);
      for (const key of loadedFamilyKeys(face.family)) keys.add(key);
    }
    if (keys.size > 0) onLoaded(keys);
  }

  function scanLoading(): void {
    if (!active) return;
    fonts?.forEach?.((face) => {
      if (face.status !== 'loading' || watched.has(face)) return;
      watched.add(face);
      void face.loaded.then(() => {
        if (!active) return;
        notify([face]);
        scanLoading();
      }, scanLoading);
    });
  }

  const listener = (event: Event): void => {
    notify((event as Partial<FontFaceSetLoadEvent>).fontfaces ?? []);
    scanLoading();
  };
  fonts.addEventListener('loadingdone', listener);
  const canScan = typeof fonts.forEach === 'function';
  if (canScan) {
    fonts.addEventListener('loading', scanLoading);
    scanLoading();
  }
  return () => {
    active = false;
    fonts.removeEventListener('loadingdone', listener);
    if (canScan) fonts.removeEventListener('loading', scanLoading);
  };
}
