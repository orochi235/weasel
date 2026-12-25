/**
 * The face the canvas draws, handed to DOM text.
 *
 * A family name means one thing to the registry and another to CSS: the kit
 * may draw `sans-serif` from a baked Inter atlas while a `font-family:
 * sans-serif` in the page resolves to Helvetica. Anything the DOM sets in
 * place of canvas text — the text edit overlay above all — asks here instead
 * of writing the name through. The answer names a private `FontFace` loaded
 * from the file `registerFontOutlines` holds for the variant the canvas
 * resolved to, with the family itself as fallback while that loads. An atlas-only family has no file, so the DOM gets
 * the browser's own face for the name.
 */

import type { FontStyle } from './fontStyle';
import { cssFamilyName, cssString } from './cssFamily';
import { resolveFontVariant } from './resolveFontVariant';
import { outlineCssSource, outlineStatus, type OutlineFaceInfo } from './outline/outlineRegistry';
import { onOutlineBytes, onOutlineRemoved } from './outline/outlineDom';

interface Loaded {
  /** The registration the face was built from, so a re-registration replaces it. */
  from: OutlineFaceInfo;
  face: FontFace | null;
  /** Settles once the face has loaded or failed; `settled` says it has. */
  done: Promise<void>;
  settled: boolean;
}

/** Private CSS family per registered outline variant, keyed `family|weight|style`: each holds that one face, so
 *  CSS has only the variant the canvas resolved to match. */
const names = new Map<string, string>();
/** Faces added to `document.fonts`, keyed `family|weight|style`. */
const faces = new Map<string, Loaded>();
const warned = new Set<string>();

function domFonts(): boolean {
  return typeof FontFace !== 'undefined' && typeof document !== 'undefined' && !!document.fonts;
}

const variantId = (family: string, weight: number, style: FontStyle): string => `${family}|${weight}|${style}`;

function nameFor(key: string): string {
  let name = names.get(key);
  if (!name) {
    name = `weasel-face-${names.size}`;
    names.set(key, name);
  }
  return name;
}

// Bytes already in hand make the DOM face too, so an edit opening later finds
// it loaded instead of starting the load itself.
onOutlineBytes((registration, bytes) => {
  if (!domFonts()) return;
  const { family, weight, style } = registration;
  ensureFace(family, weight, style, bytes);
});

// A registration removed, replaced, or failed takes its face out of `document.fonts` at once, so the browser stops
// matching it whether or not anyone asks for the family again.
onOutlineRemoved((registration) => {
  const { family, weight, style } = registration;
  const key = variantId(family, weight, style);
  const loaded = faces.get(key);
  if (loaded?.from !== registration) return;
  if (loaded.face && domFonts()) document.fonts.delete(loaded.face);
  faces.delete(key);
});

/**
 * What DOM text in `family` at this variant is set in, read from the variant the canvas resolved it to: the private
 * face of exactly that variant's outline registration when it has one, and the resolved family's own name (then
 * `family`'s, where the canvas substituted another) as the fallback.
 */
function domFamily(family: string, weight: number, style: FontStyle): { css: string; key: string | null } {
  if (!domFonts()) return { css: cssFamilyName(family), key: null };
  const { source, resolved, entry } = resolveFontVariant(family, weight, style);
  const target = resolved.family;
  const fallback = target === family ? cssFamilyName(family) : `${cssFamilyName(target)}, ${cssFamilyName(family)}`;
  if (source === 'canvas') return { css: fallback, key: null };
  const status = outlineStatus(target, resolved.weight, resolved.style);
  if (status === null || status === 'failed') {
    if (entry && !warned.has(target)) {
      warned.add(target);
      console.warn(
        `weasel: "${target}" draws from a baked atlas with no font file registered for the variant it draws, so ` +
        `DOM text in it (the text edit overlay) uses the browser's own "${target}" and will not match the ` +
        `canvas. Register the file the atlas was baked from: registerFontOutlines("${target}", …).`,
      );
    }
    return { css: fallback, key: null };
  }
  const key = variantId(target, resolved.weight, resolved.style);
  ensureFace(target, resolved.weight, resolved.style);
  return { css: `${cssString(nameFor(key))}, ${fallback}`, key };
}

/**
 * The CSS `font-family` value that sets DOM text in the face the canvas draws
 * for `family` at this variant, read from the variant it resolves to.
 *
 * - A family the canvas draws through the browser (`registerCanvasFont`, or
 *   the `'canvas'` fallback policy) comes back as the name itself, quoted as
 *   CSS needs it: the DOM already resolves the name to the same face.
 * - A family drawn from a baked atlas or from outlines comes back as a private
 *   face built from the `registerFontOutlines` file of exactly the variant the
 *   canvas draws, followed by the family as the fallback.
 * - Where the canvas substitutes another family (the `'substitute'` policy),
 *   the face and the fallback are the substitute's, followed by `family`.
 *
 * Starts loading the face on first call and never waits for it; ask
 * {@link cssFontFamilyLoading} for that. Outside a browser, `family` comes
 * back as the name itself.
 */
export function cssFontFamily(family: string, weight = 400, style: FontStyle = 'normal'): string {
  return domFamily(family, weight, style).css;
}

/**
 * The load still in flight for the face {@link cssFontFamily} names for
 * `family` at this variant, or `null` when there is nothing to wait for: it
 * has loaded or failed, or the DOM uses a family name as it stands. Starts the
 * load like `cssFontFamily` does, and never rejects.
 *
 * `null` rather than a settled promise, so a caller whose face is loaded goes
 * on in the same task instead of a microtask later.
 */
export function cssFontFamilyLoading(
  family: string, weight = 400, style: FontStyle = 'normal',
): Promise<void> | null {
  const { key } = domFamily(family, weight, style);
  const loaded = key === null ? undefined : faces.get(key);
  return loaded && !loaded.settled ? loaded.done : null;
}

function ensureFace(family: string, weight: number, style: FontStyle, bytes?: ArrayBuffer): void {
  const key = variantId(family, weight, style);
  const name = nameFor(key);
  const css = outlineCssSource(family, weight, style);
  if (!css) return;
  const have = faces.get(key);
  if (have?.from === css.registration) return;
  if (have?.face) document.fonts.delete(have.face);

  let settle!: () => void;
  const entry: Loaded = {
    from: css.registration, face: null, settled: false,
    done: new Promise<void>((r) => { settle = r; }),
  };
  const finish = () => {
    entry.settled = true;
    settle();
  };
  faces.set(key, entry);
  // `swap`: once the overlay's hold runs out it shows the fallback, never nothing.
  const descriptors: FontFaceDescriptors = { weight: String(weight), style, display: 'swap' };
  const add = (face: FontFace) => {
    if (faces.get(key) !== entry) return finish();
    entry.face = face;
    document.fonts.add(face);
    face.load().then(finish, () => {
      finish();
      // The fallback in the stack keeps the text visible; say why it differs.
      console.warn(`weasel: could not load "${family}" (${weight}/${style}) for DOM text; ` +
        'the text edit overlay falls back to the browser\'s own face.');
    });
  };
  if ('src' in css) add(new FontFace(name, css.src, descriptors));
  // Bytes in hand spare the browser fetching the same URL a second time.
  else if (bytes !== undefined) add(new FontFace(name, bytes, descriptors));
  else if ('url' in css) add(new FontFace(name, css.url, descriptors));
  else css.bytes().then((buf) => add(new FontFace(name, buf, descriptors)), finish);
}

/** @internal Test seam — module state. */
export function _resetDomFacesForTests(): void {
  if (typeof document !== 'undefined' && document.fonts) {
    for (const { face } of faces.values()) if (face) document.fonts.delete(face);
  }
  names.clear();
  faces.clear();
  warned.clear();
}
