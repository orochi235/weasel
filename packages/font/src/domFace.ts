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

import { createPart } from '@weasel-js/registry';
import type { FontStyle } from './fontStyle';
import { cssFamilyName, cssString, cssUnescape } from './cssFamily';
import { resolveFontVariant } from './resolveFontVariant';
import { outlineCssSource, outlineStatus, type OutlineFaceInfo } from './outline/registering/outlineRegistry';
import { onOutlineBytes, onOutlineRemoved } from './outline/registering/outlineDom';

type FaceOutcome = 'loaded' | 'fallback';

interface Loaded {
  /** The registration the face was built from, so a re-registration replaces it. */
  from: OutlineFaceInfo;
  face: FontFace | null;
  done: Promise<FaceOutcome>;
  outcome: FaceOutcome | null;
  finish(outcome: FaceOutcome): void;
}

/** Private CSS family per registered outline variant, keyed `family|weight|style`: each holds that one face, so
 *  CSS has only the variant the canvas resolved to match. */
const names = new Map<string, string>();
/** The documents {@link facesIn} has made a map for, held weakly so an iframe's goes with its frame. */
const documents = new Set<WeakRef<Document>>();
const warned = new Set<string>();

const ownDocument = (): Document | undefined => (typeof document === 'undefined' ? undefined : document);

/** The `FontFace` to build `doc`'s faces with, its own window's, or `undefined` where it can hold none. */
function faceClassFor(doc: Document | undefined): typeof FontFace | undefined {
  if (!doc?.fonts) return undefined;
  if (doc !== ownDocument()) return doc.defaultView?.FontFace;
  return typeof FontFace === 'undefined' ? undefined : FontFace;
}

/** Faces added to a document's font set, keyed `family|weight|style`. A document matches only the faces in its own
 *  set, so text in an iframe needs its own. */
const facesIn = createPart((doc: Document): Map<string, Loaded> => {
  documents.add(new WeakRef(doc));
  return new Map();
});

/** Every document still alive that DOM text was asked for in. */
function liveDocuments(): Document[] {
  const live: Document[] = [];
  for (const ref of documents) {
    const doc = ref.deref();
    if (doc) live.push(doc);
    else documents.delete(ref);
  }
  return live;
}

/** `src` with each `url()` made absolute against the script's document, which is where the canvas reads it from: a
 *  face built in an iframe would resolve it against the iframe's own address. */
function absoluteSrc(src: string): string {
  return src.replace(/url\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|((?:[^"'()\\\s]|\\.)*))\s*\)/gi, (whole, dq, sq, bare) => {
    const url = cssUnescape(dq ?? sq ?? bare);
    return URL.canParse(url, document.baseURI) ? `url(${cssString(new URL(url, document.baseURI).href)})` : whole;
  });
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
  const { family, weight, style } = registration;
  const own = ownDocument();
  for (const doc of new Set(own ? [own, ...liveDocuments()] : [])) ensureFace(doc, family, weight, style, bytes);
});

// A registration removed, replaced, or failed takes its face out of every document at once, so the browser stops
// matching it whether or not anyone asks for the family again.
onOutlineRemoved((registration) => {
  const { family, weight, style } = registration;
  const key = variantId(family, weight, style);
  for (const doc of liveDocuments()) {
    const faces = facesIn(doc);
    const loaded = faces.get(key);
    if (loaded?.from !== registration) continue;
    if (loaded.face) doc.fonts?.delete(loaded.face);
    loaded.finish('fallback');
    faces.delete(key);
  }
});

/**
 * What `doc`'s text in `family` at this variant is set in, read from the variant the canvas resolved it to: the private
 * face of exactly that variant's outline registration when it has one, and the resolved family's own name (then
 * `family`'s, where the canvas substituted another) as the fallback.
 */
function domFamily(
  family: string, weight: number, style: FontStyle, doc: Document | undefined,
): { css: string; key: string | null; failed?: boolean } {
  if (!doc || !faceClassFor(doc)) return { css: cssFamilyName(family), key: null };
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
    return { css: fallback, key: null, failed: status === 'failed' };
  }
  const key = variantId(target, resolved.weight, resolved.style);
  ensureFace(doc, target, resolved.weight, resolved.style);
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
 * The private face is added to `doc`, the script's own document by default: a
 * document draws only the faces in its own font set, so text in a same-origin
 * iframe needs the iframe's document here.
 *
 * Starts loading the face on first call and never waits for it; ask
 * {@link cssFontFamilyLoading} for that. Outside a browser, or in a document
 * no window shows, `family` comes back as the name itself.
 */
export function cssFontFamily(
  family: string, weight = 400, style: FontStyle = 'normal', doc: Document | undefined = ownDocument(),
): string {
  return domFamily(family, weight, style, doc).css;
}

/**
 * The load still in flight for the face {@link cssFontFamily} names for
 * `family` at this variant in `doc`, or `null` when there is nothing to wait for: it
 * has loaded or failed, or the DOM uses a family name as it stands. Starts the
 * load like `cssFontFamily` does, and never rejects.
 *
 * `null` rather than a settled promise, so a caller whose face is loaded goes
 * on in the same task instead of a microtask later.
 */
export function cssFontFamilyLoading(
  family: string, weight = 400, style: FontStyle = 'normal', doc: Document | undefined = ownDocument(),
): Promise<void> | null {
  const { key } = domFamily(family, weight, style, doc);
  const loaded = key === null || !doc ? undefined : facesIn(doc).get(key);
  return loaded?.outcome === null ? loaded.done.then(() => undefined) : null;
}

/**
 * The registered outline face's load result in `doc`, or its pending load. Returns `null` for a family that
 * uses the browser's own CSS face. The pending load always fulfills.
 */
export function cssOutlineFaceOutcome(
  family: string, weight = 400, style: FontStyle = 'normal', doc: Document | undefined = ownDocument(),
): 'loaded' | 'fallback' | Promise<'loaded' | 'fallback'> | null {
  const { key, failed } = domFamily(family, weight, style, doc);
  if (failed) return 'fallback';
  const entry = key === null || !doc ? undefined : facesIn(doc).get(key);
  return entry ? entry.outcome ?? entry.done : null;
}

function ensureFace(doc: Document, family: string, weight: number, style: FontStyle, bytes?: ArrayBuffer): void {
  const Face = faceClassFor(doc);
  if (!Face) return;
  const faces = facesIn(doc);
  const key = variantId(family, weight, style);
  const name = nameFor(key);
  const css = outlineCssSource(family, weight, style);
  if (!css) return;
  const have = faces.get(key);
  if (have?.from === css.registration) return;
  if (have?.face) doc.fonts.delete(have.face);

  have?.finish('fallback');
  let settle!: (outcome: FaceOutcome) => void;
  const entry: Loaded = {
    from: css.registration, face: null, outcome: null,
    done: new Promise<FaceOutcome>((resolve) => { settle = resolve; }),
    finish(outcome) {
      if (entry.outcome !== null) return;
      entry.outcome = outcome;
      settle(outcome);
    },
  };
  faces.set(key, entry);
  // `swap`: once the overlay's hold runs out it shows the fallback, never nothing.
  const descriptors: FontFaceDescriptors = { weight: String(weight), style, display: 'swap' };
  const add = (face: FontFace) => {
    if (faces.get(key) !== entry) return entry.finish('fallback');
    entry.face = face;
    doc.fonts.add(face);
    face.load().then(() => entry.finish('loaded'), () => {
      entry.finish('fallback');
      // The fallback in the stack keeps the text visible; say why it differs.
      console.warn(`weasel: could not load "${family}" (${weight}/${style}) for DOM text; ` +
        'the text edit overlay falls back to the browser\'s own face.');
    });
  };
  const from = (src: string) => (doc === ownDocument() ? src : absoluteSrc(src));
  if ('src' in css) add(new Face(name, from(css.src), descriptors));
  // Bytes in hand spare the browser fetching the same URL a second time.
  else if (bytes !== undefined) add(new Face(name, bytes, descriptors));
  else if ('url' in css) add(new Face(name, from(css.url), descriptors));
  else void css.bytes().then((buf) => add(new Face(name, buf, descriptors))).catch(() => entry.finish('fallback'));
}

/** @internal Test seam — module state. */
export function _resetDomFacesForTests(): void {
  for (const doc of liveDocuments()) {
    const faces = facesIn(doc);
    for (const { face } of faces.values()) if (face) doc.fonts?.delete(face);
    faces.clear();
  }
  names.clear();
  warned.clear();
}
