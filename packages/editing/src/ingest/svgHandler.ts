/**
 * The kit's `image/svg+xml` content handler.
 *
 * Default: a dropped SVG stays **one scene node** — an embedded image
 * (`data.image.src` as a `data:image/svg+xml;…` URI, source bytes preserved
 * verbatim). Chromium's `createImageBitmap` rejects raw SVG blobs, so this
 * handler measures via an `Image` element instead, falling back to 300×150
 * (the CSS default object size) when the file declares no intrinsic
 * dimensions.
 *
 * `<SceneCanvas ingestion={{ svg: { unpack: unpackSvgFiles } }}>` switches to
 * parsing the file into native scene nodes. The unpacker is injected because
 * the SVG parser lives in `@weasel-js/svg`, which depends on this package.
 *
 * At priority -90 (the `ingest` preset brings it to each canvas): ahead of `kit:image` (-100) so SVG files
 * never hit the raster measure path, still behind any consumer handler
 * (default 0).
 */
import type { ContentHandlerEntry, IngestCtx } from '@weasel-js/core';
import type { IngestItem } from '@weasel-js/routing';
import { embedFilesAsImageNodes, type Measure } from './imageHandler';

export const SVG_MIME = 'image/svg+xml';
/** The SVG MIME as Chromium's async clipboard round-trips a web custom format. */
export const SVG_MIME_WEB = `web ${SVG_MIME}`;

// CSS default object size — what browsers use for replaced content with no
// intrinsic dimensions (e.g. a viewBox-only SVG in an <img>).
const FALLBACK_WIDTH = 300;
const FALLBACK_HEIGHT = 150;

/**
 * True for file items that are SVG by MIME — or by `.svg` extension when
 * the source offered no usable type (an empty `File.type` normalizes to
 * `application/octet-stream` at materialization).
 */
export function isSvgFileItem(item: IngestItem): boolean {
  if (item.kind !== 'file') return false;
  if (item.mime === SVG_MIME) return true;
  return item.mime === 'application/octet-stream' && /\.svg$/i.test(item.file.name);
}

/**
 * Strict-prefix sniff: could this text be an SVG document? `<svg` (or an XML
 * prolog, then `<svg`) must
 * open the document — no mid-document substring scans. Exists because Safari drops both custom MIMEs
 * and `image/svg+xml` from async clipboard writes, leaving `text/plain` as
 * the only surviving flavor of an SVG copy.
 */
export function sniffSvgText(text: string): boolean {
  let t = text.trimStart();
  for (;;) {
    t = t.trimStart();
    if (t.startsWith('<?')) {
      const end = t.indexOf('?>');
      if (end < 0) return false;
      t = t.slice(end + 2);
      continue;
    }
    if (t.startsWith('<!--')) {
      const end = t.indexOf('-->');
      if (end < 0) return false;
      t = t.slice(end + 3);
      continue;
    }
    // Skipping ANY doctype is safe — a non-SVG doctype's root element fails
    // the final `<svg` check anyway.
    if (/^<!doctype/i.test(t)) {
      const end = doctypeEnd(t);
      if (end < 0) return false;
      t = t.slice(end + 1);
      continue;
    }
    break;
  }
  return /^<svg[\s>/]/i.test(t);
}

/** The index of the `>` closing the DOCTYPE `t` opens, past quoted literals and an internal subset
 *  (`[ … ]`, whose declarations hold `>`s of their own); -1 when it never closes. */
function doctypeEnd(t: string): number {
  let quote = '';
  let inSubset = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quote) {
      if (c === quote) quote = '';
    } else if (c === '"' || c === "'") {
      quote = c;
    } else if (c === '[') {
      inSubset = true;
    } else if (c === ']') {
      inSubset = false;
    } else if (c === '>' && !inSubset) {
      return i;
    } else if (inSubset && t.startsWith('<!--', i)) {
      const close = t.indexOf('-->', i + 4);
      if (close < 0) return -1;
      i = close + 2;
    }
  }
  return -1;
}

const defaultMeasure: Measure = async (file) => {
  const svg = file.type === SVG_MIME ? file : file.slice(0, file.size, SVG_MIME);
  const url = URL.createObjectURL(svg);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return {
      width: img.naturalWidth || FALLBACK_WIDTH,
      height: img.naturalHeight || FALLBACK_HEIGHT,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
};

let measure: Measure = defaultMeasure;

export const kitSvgHandler: ContentHandlerEntry = {
  id: 'kit:svg',
  // Files by MIME/extension, strings typed as SVG, and the text/plain fallback
  // flavor: SVG markup pasted as plain text (the only flavor Safari lets an SVG copy keep).
  match: (item) =>
    isSvgFileItem(item)
    || (item.kind === 'string'
      && (item.mime === SVG_MIME || item.mime === SVG_MIME_WEB
        || (item.mime === 'text/plain' && sniffSvgText(item.text)))),
  types: [SVG_MIME, SVG_MIME_WEB, 'application/octet-stream', 'text/plain'],
  priority: -90,
  handle(items, ctx: IngestCtx) {
    const files = items.flatMap((it) => (it.kind === 'file' ? [it.file] : []));
    // String items are spellings of one copy, so one of them lands, typed SVG ahead of text/plain: none when
    // a file some handler took rides beside them, or when the weasel-JSON handler already pasted this event's
    // copy. WARNING: this read must stay before any `await` in this handle — the sync-ordering of handler
    // microtasks is what makes the flag visible.
    const strings = items.filter((it) => it.kind === 'string');
    const markup = strings.find((it) => it.mime !== 'text/plain') ?? strings[0];
    if (markup && !ctx.consumedWeaselPayload && !(ctx.claimed ?? ctx.items ?? items).some((it) => it.kind === 'file')) {
      files.push(new File([markup.text], 'pasted.svg', { type: SVG_MIME }));
    }
    if (files.length === 0) return;
    if (ctx.svg?.unpack) return ctx.svg.unpack(files, ctx);
    // Thunk (not the variable) so the test seam is read at call time.
    return embedFilesAsImageNodes(files, ctx, {
      measure: (f) => measure(f),
      mimeOverride: SVG_MIME,
    });
  },
};

/** @internal test seam — override the Image-element measurer (jsdom can't
 *  decode SVG). Not part of the public barrel. */
export function __setSvgMeasureForTests(fn: Measure): void {
  measure = fn;
}

/** @internal test seam — restore the default measurer. */
export function _resetSvgHandlerSeamsForTests(): void {
  measure = defaultMeasure;
}
