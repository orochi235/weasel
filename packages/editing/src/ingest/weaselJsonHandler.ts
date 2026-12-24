/**
 * The kit's weasel-JSON clipboard content handler.
 *
 * Consumes `application/x-weasel-clipboard+json` payloads in either MIME
 * spelling (Chromium's async-clipboard API round-trips custom formats with
 * a `web ` prefix), `text/plain` that sniffs as the wire format, and
 * `text/plain` SVG carrying the wire format embedded in a `<metadata>`
 * element (Chromium's DOM paste event exposes ONLY `text/plain`). It replays
 * them as a paste through the hosting canvas's adapter, mirroring
 * `useClipboardOps.paste`'s op construction exactly so OS-arriving pastes
 * and in-memory pastes are indistinguishable in history.
 *
 * `runIngest` consumes items at *match* time, so "leave it for other
 * handlers" is the match's job: non-weasel `text/plain` never matches, and an
 * SVG carrying a payload matches only on a canvas that can paste it, so
 * elsewhere `kit:svg` places it as the picture it is. The raw JSON flavors are
 * claimed either way, and declined inert when the canvas cannot paste or no
 * flavor parses, so they never land as text.
 */
import type { NodeId, ContentHandlerEntry, IngestCtx } from '@weasel-js/core';
import type { IngestItem } from '@weasel-js/routing';
import type { InsertAdapter } from '@weasel-js/core/engine';
import { dwarn } from '@weasel-js/core';
// Direct module import (not the ./index barrel) to avoid a cycle — the
// barrel re-exports this handler.
import { sniffSvgText } from './svgHandler';
import { WEASEL_CLIPBOARD_MIME, WEASEL_CLIPBOARD_MIME_WEB, sniffWeaselClipboardText, parseWeaselClipboardText, extractWeaselClipboardFromSvg } from '../clipboard';
import { materializePaste } from '../clipboard/materializePaste';
import type { PasteRun } from '../clipboard/pasteRun';

/** text/plain SVG whose `<metadata>` carries a verified weasel payload —
 *  the draw→draw DOM-paste flavor (Chromium exposes only text/plain there).
 *  The `<metadata` guard keeps match cheap on arbitrary external SVG pastes
 *  before the extraction runs. */
const isMetadataBearingSvg = (text: string): boolean =>
  /<metadata[\s>]/i.test(text)
  && sniffSvgText(text)
  && extractWeaselClipboardFromSvg(text) !== null;

/** Per paste adapter, the run of pastes of the payload it last pasted, keyed on the payload's text, so a run of
 *  Cmd+V steps on from the last paste, as `useClipboard`'s in-memory paste does. A drop neither reads nor writes it. */
const lastPasted = new WeakMap<object, PasteRun>();

/** Whether this arrival's canvas can paste a weasel copy; with no ctx, as `couldClaim` asks, it could. */
const canPaste = (ctx: IngestCtx | undefined): boolean => ctx === undefined || !!ctx.clipboard?.adapter.commitPaste;

/** The first of `items` holding a usable weasel copy, its payload text and parsed nodes; null when none does. */
function firstUsable(
  items: readonly IngestItem[],
  reviver: ((key: string, value: unknown) => unknown) | undefined,
): { text: string; nodes: unknown[] } | null {
  for (const item of items) {
    if (item.kind !== 'string') continue;
    const text = sniffSvgText(item.text) ? extractWeaselClipboardFromSvg(item.text) : item.text;
    const nodes = text === null ? null : parseWeaselClipboardText(text, reviver);
    if (text !== null && nodes !== null) return { text, nodes };
  }
  return null;
}

/** The content handler that pastes nodes a kit canvas copied, from the clipboard's weasel JSON or an SVG carrying it. */
export const kitWeaselJsonHandler: ContentHandlerEntry = {
  id: 'kit:weasel-json',
  // Above the other kit handlers (-100/-90) so weasel payloads never fall
  // through to the SVG/text paths; still below consumer handlers (default 0).
  priority: -50,
  match: (item, ctx) =>
    item.kind === 'string'
    && (item.mime === WEASEL_CLIPBOARD_MIME
      || item.mime === WEASEL_CLIPBOARD_MIME_WEB
      || (item.mime === 'text/plain'
        && (sniffWeaselClipboardText(item.text) || (canPaste(ctx) && isMetadataBearingSvg(item.text))))),
  types: [WEASEL_CLIPBOARD_MIME, WEASEL_CLIPBOARD_MIME_WEB, 'text/plain'],
  handle(items, ctx: IngestCtx) {
    const clipboard = ctx.clipboard;
    if (!clipboard) {
      dwarn('clipboard', 'weasel payload arrived but ctx.clipboard is not wired (ingestion.clipboard disabled or absent) — declining');
      return;
    }
    if (!clipboard.adapter.commitPaste) {
      dwarn('clipboard', 'weasel payload arrived but the clipboard adapter lacks commitPaste — declining');
      return;
    }
    // A canvas that can paste weasel copies owns this one, pasted or not: kit:svg's text/plain fallback declines its
    // SVG flavor. WARNING: no `await` before this — the flag must be written before lower handlers' microtasks run.
    ctx.consumedWeaselPayload = true;
    const usable = firstUsable(items, clipboard.reviver);
    if (usable === null) {
      dwarn('clipboard', 'weasel payload unusable in every flavor — declining (see prior warning if a parse threw)');
      return;
    }
    pasteNodes(clipboard.adapter, usable, ctx);
  },
};

/** Paste `nodes` through `adapter`: a drop (`ctx.point` set) at its point, a paste at the next step of the run of
 *  pastes of the same payload. A drop starts no run and leaves the paste run as it was. */
function pasteNodes(adapter: InsertAdapter<{ id: string }>, { text, nodes }: { text: string; nodes: unknown[] }, ctx: IngestCtx): void {
  const paste = ctx.point == null;
  const result = materializePaste(adapter, { items: nodes }, {
    currentSelection: [...ctx.operands.get()],
    dropPoint: ctx.point,
    onOmitted: ctx.clipboard?.onOmitted,
    collectOmitted: ctx.clipboard?.onPaste !== undefined,
    ...(paste ? { run: lastPasted.get(adapter) ?? null, key: text } : {}),
  });
  if (!result) return;
  ctx.applyOps(result.ops, 'Paste');
  ctx.operands.set(result.newIds as NodeId[]);
  if (paste) lastPasted.set(adapter, result.run);
  ctx.clipboard?.onPaste?.(result.newIds as NodeId[], result.omitted);
}
