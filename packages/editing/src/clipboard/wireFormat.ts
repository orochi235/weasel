import { decodeSnapshot, snapshotReplacer } from '@weasel-js/core';
import { dwarn } from '@weasel-js/routing';

/** MIME type the kit writes its full-fidelity clipboard payload under, so a
 *  copy/paste between two weasel canvases round-trips scene nodes rather than
 *  the SVG or text flavors other apps read. */
export const WEASEL_CLIPBOARD_MIME = 'application/x-weasel-clipboard+json';
/** Chromium's async-clipboard spelling for custom formats. */
export const WEASEL_CLIPBOARD_MIME_WEB = `web ${WEASEL_CLIPBOARD_MIME}`;

interface WeaselClipboardPayload { weaselClipboard: 1; nodes: unknown[] }

/** Serialize snapshot items into the versioned wire text.
 *
 *  JSON drops a function-valued field (a container's `clipFromPose`, a
 *  node's `derivePath`). A scene adapter's snapshot also carries each one's
 *  `SceneRegistry` key (`clipFromPoseKey`, `derivePathKey`, …), which does
 *  cross, and its paste restores the function from the pasting scene's
 *  registry. A function that is not registered does not survive. Written with the snapshot codec unless
 *  `replacer` says otherwise, so typed arrays and non-finite numbers cross. */
export function buildWeaselClipboardText(
  items: unknown[],
  replacer: (key: string, value: unknown) => unknown = snapshotReplacer,
): string {
  const payload: WeaselClipboardPayload = { weaselClipboard: 1, nodes: items };
  return JSON.stringify(payload, replacer);
}

const isPayload = (parsed: Partial<WeaselClipboardPayload> | null): parsed is WeaselClipboardPayload =>
  !!parsed && parsed.weaselClipboard === 1 && Array.isArray(parsed.nodes);

/** Cheap check: is this text a payload {@link parseWeaselClipboardText}
 *  accepts? A JSON-object pre-check, then a guarded parse. */
export function sniffWeaselClipboardText(text: string): boolean {
  if (!/^\s*\{/.test(text)) return false;
  try {
    return isPayload(JSON.parse(text) as Partial<WeaselClipboardPayload> | null);
  } catch {
    return false;
  }
}

// `[^>]*` is safe for OUR serializer's output only: attribute values are
// XML-escaped, so no raw `>` can appear inside the tag.
const SVG_OPEN_TAG = /<svg(?:\s[^>]*)?>/i;

/**
 * Embed a weasel clipboard payload in an SVG document as a `<metadata>`
 * child of the root — legal SVG 1.1, ignored by external tools — so one
 * `text/plain` flavor serves both audiences.
 *
 * Intended for OUR serializer's output only (`serializeSvg` — single
 * `<svg ...>` open tag, XML-escaped attributes). When no open tag is found
 * the input is returned unchanged with a debug warning.
 */
export function embedWeaselMetadataInSvg(svgText: string, payloadText: string): string {
  const open = SVG_OPEN_TAG.exec(svgText);
  if (!open) {
    dwarn('clipboard', 'embedWeaselMetadataInSvg: no <svg ...> open tag found — returning input unchanged');
    return svgText;
  }
  const cdata = `<![CDATA[${payloadText.replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;
  const at = open.index + open[0].length;
  return `${svgText.slice(0, at)}<metadata>${cdata}</metadata>${svgText.slice(at)}`;
}

/**
 * The weasel clipboard payload embedded in SVG text by
 * {@link embedWeaselMetadataInSvg}, or null when the first `<metadata>` block
 * is absent or not the weasel wire format. A text scan, not an XML parse.
 */
export function extractWeaselClipboardFromSvg(svgText: string): string | null {
  const open = /<metadata(?:\s[^>]*)?>/i.exec(svgText);
  if (!open) return null;
  // CDATA sections are read whole before looking for the close, so a payload holding `</metadata>` survives.
  const sections: string[] = [];
  let plain = '';
  let at = open.index + open[0].length;
  for (;;) {
    const cdata = svgText.indexOf('<![CDATA[', at);
    // Only the text before the next section is searched, so each character is scanned once.
    const close = svgText.slice(at, cdata < 0 ? undefined : cdata).search(/<\/metadata>/i);
    if (close >= 0) {
      plain += svgText.slice(at, at + close);
      break;
    }
    if (cdata < 0) return null;
    const end = svgText.indexOf(']]>', cdata + 9);
    if (end < 0) return null;
    plain += svgText.slice(at, cdata);
    sections.push(svgText.slice(cdata + 9, end));
    at = end + 3;
  }
  const payload = sections.length > 0 ? sections.join('') : plain;
  return sniffWeaselClipboardText(payload) ? payload : null;
}

/** Parse wire text to snapshot items, or null when malformed/mismatched
 *  (callers decline to the next content handler). Decoded with the snapshot codec unless `reviver` says otherwise;
 *  a `reviver` that throws declines too, logged with `console.error`. */
export function parseWeaselClipboardText(text: string, reviver?: (key: string, value: unknown) => unknown): unknown[] | null {
  let reviverThrew = false;
  const revive = reviver && ((key: string, value: unknown): unknown => {
    try {
      return reviver(key, value);
    } catch (err) {
      reviverThrew = true;
      throw err;
    }
  });
  try {
    const parsed = JSON.parse(text, revive as Parameters<typeof JSON.parse>[1]) as
      Partial<WeaselClipboardPayload> | null;
    if (!isPayload(parsed)) return null;
    return reviver ? parsed.nodes : (decodeSnapshot(parsed.nodes) as unknown[]);
  } catch (err) {
    if (reviverThrew) console.error('weasel clipboard: the paste reviver threw, so the paste was declined.', err);
    else dwarn('clipboard', `weasel payload failed to parse: ${String(err)}`);
    return null;
  }
}

/**
 * The selected roots of a copied snapshot's `items`: an item whose `parent` is null, or was not copied with
 * it. A copied container's snapshot carries its whole subtree beside it, so handing every item's id to an
 * export as a root would write each descendant twice: under its container, and again on its own.
 */
export function clipboardSnapshotRootIds(items: readonly { id: string; parent: string | null }[]): string[] {
  const copied = new Set(items.map((n) => n.id));
  return items.filter((n) => n.parent == null || !copied.has(n.parent)).map((n) => n.id);
}
