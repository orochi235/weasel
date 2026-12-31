import { type RenderDiagnostic, type RenderDiagnosticSink, type RenderNeeds } from '@weasel-js/core';
import { isPaintKindKnown, warmPaintKinds } from '@weasel-js/renderer';
import { isSolidPaint, type Stroke } from '@weasel-js/paint';
import { markerOf } from '@weasel-js/stroke';
import { isGenericFamily, outlineStatus, warmFonts, type FontRequest } from '@weasel-js/font';
import { loadTextOutlines, numericWeight, resolveTextStyle } from '@weasel-js/text';
import type { SerializeOptions } from './serializeOptions';
import type { SvgNode, SvgTextNode } from '../types';
import { PaintServerRegistry } from '../paint/paintServers';
import { drawsOutline, pathDrawn, strokesAsWritten } from './pathForm';
import { drawsAlignedCopy } from '../stroke/alignedPathStroke';
import { registerPaintServers } from './registerPaintServers';
import { scriptSizeFace } from '../text/serializeText';
import { renderedFace, requestedFaces } from '../text/textModes';

/**
 * What `serializeSvg(nodes)` reads that loads on demand: the paint kind of
 * every fill and stroke it writes as a paint server, and the face of every
 * run whose script size it takes from font metrics. The kinds come from the
 * serializer's own paint pre-pass, on its strokes as it writes them, so the two cannot disagree. Registered
 * kinds are included. Every text node's own face, whose metrics place its first
 * baseline wherever no layout does, unless it is a generic family such as `sans-serif`. Given the `textLayout` the export will run, every face
 * a text node is set in, which that layout measures with; so too under a
 * `text` mode other than `'live'`, which outlines or embeds those faces, and
 * for a node that shrinks to fit, which is measured to find its size. The default viewBox also measures visible text.
 */
export function svgNeeds(nodes: readonly SvgNode[], opts: Pick<SerializeOptions, 'textLayout' | 'text' | 'viewBox'> = {}): RenderNeeds {
  const registry = new PaintServerRegistry();
  const written = strokesAsWritten(nodes);
  registerPaintServers(written, registry);
  const fonts = new Map<string, FontRequest>();
  const kinds = new Set(registry.paintKinds());
  const addHeads = (stroke: Heads | null | undefined, outlined = false) => markerPaintKinds(stroke, outlined).forEach((kind) => kinds.add(kind));
  const add = (face: Required<FontRequest>) => fonts.set(`${face.family}|${face.weight}|${face.style}`, face);
  const walk = (list: readonly SvgNode[], visible = true) => {
    for (const n of list) {
      const shown = visible && !n.hidden;
      if (n.kind === 'group') walk(n.children, shown);
      else if (n.kind === 'text') {
        const base = baseFaceOf(n);
        if (!isGenericFamily(base.family)) add(base);
        if (opts.textLayout || readsOutlines(opts) || n.fit === 'shrink') requestedFaces(n, true).forEach(add);
        else if (!opts.viewBox && shown) requestedFaces(n, true).filter((face) => !isGenericFamily(face.family)).forEach(add);
        for (const run of n.runs ?? []) {
          const face = scriptSizeFace(run, n.style);
          if (face) add(face);
        }
      }
    }
  };
  const walkHeads = (list: readonly SvgNode[]): void => {
    for (const n of list) {
      if (n.kind === 'group') {
        addHeads(n.stroke);
        walkHeads(n.children);
      } else if (n.kind === 'path') {
        const drawn = pathDrawn(n);
        if (drawn.kind === 'group') walkHeads(drawn.children);
        else addHeads(drawn.stroke, drawsOutline(drawn) && !drawsAlignedCopy(drawn.stroke));
      } else if (n.kind === 'text') {
        addHeads(n.stroke);
        for (const run of n.runs ?? []) addHeads(run.stroke);
      }
    }
  };
  walk(nodes);
  walkHeads(written);
  return { fonts: [...fonts.values()], paintKinds: [...kinds] };
}

type Heads = Partial<Pick<Stroke, 'markerStart' | 'markerMid' | 'markerEnd'>>;

/** The kinds of the paint servers `stroke`'s heads are written with: their own, where the marker's def is written here. */
function markerPaintKinds(stroke: Heads | null | undefined, outlined: boolean): string[] {
  return [stroke?.markerStart, stroke?.markerMid, stroke?.markerEnd].flatMap((ref) => {
    const entry = markerOf(ref);
    if (!entry || (entry.toSvg && !outlined)) return [];
    return [entry.fill, entry.outline ? entry.outline.paint : undefined]
      .flatMap((paint) => (typeof paint === 'object' && !isSolidPaint(paint) ? [paint.kind] : []));
  });
}

/** The face `n`'s style names, which the writer reads the half leading off where no layout places its lines. */
function baseFaceOf(n: SvgTextNode): Required<FontRequest> {
  const style = resolveTextStyle(n.style);
  return { family: style.fontFamily, weight: numericWeight(style.fontWeight), style: style.fontStyle };
}

const readsOutlines = (opts: Pick<SerializeOptions, 'textLayout' | 'text'>): boolean => (opts.text ?? 'live') !== 'live';

/** Every text node in `nodes`, through groups. */
function textNodes(nodes: readonly SvgNode[], out: SvgTextNode[] = []): SvgTextNode[] {
  for (const n of nodes) {
    if (n.kind === 'group') textNodes(n.children, out);
    else if (n.kind === 'text') out.push(n);
  }
  return out;
}

/**
 * Load what {@link svgNeeds} lists, so a `serializeSvg(nodes, opts)` issued
 * after it resolves writes every paint server's def, and every script size and
 * laid-out line from the face it renders in, and under a `text` mode other
 * than `'live'` the outlines of every face text is set in. Only those load: a lazily registered kind or font the
 * nodes do not use is never fetched, and cannot fail the export. A kind
 * nothing registered is passed over; the export warns about it instead.
 * Given `report`, a load that fails is reported there, and the rest still
 * load, rather than rejecting.
 */
export function warmSvg(
  nodes: readonly SvgNode[], opts: Pick<SerializeOptions, 'textLayout' | 'text' | 'viewBox'> = {}, report?: RenderDiagnosticSink,
): Promise<void> {
  const needs = svgNeeds(nodes, opts);
  const kinds = needs.paintKinds.filter(isPaintKindKnown);
  const outlines = readsOutlines(opts) ? textNodes(nodes) : [];
  if (!report) {
    return Promise.all([warmFonts(needs.fonts), warmPaintKinds(kinds), ...outlines.map(loadOutlinesOf)]).then(() => undefined);
  }
  const loads: { load: () => Promise<unknown>; lost: (err: unknown) => RenderDiagnostic }[] = [
    ...needs.fonts.map((f) => ({ load: () => warmFonts([f]), lost: (err: unknown) => fontLost(f.family, err) })),
    ...kinds.map((k) => ({
      load: () => warmPaintKinds([k]),
      lost: (err: unknown) => ({ kind: 'paint-kind' as const, subject: k, message: `the paint kind "${k}" did not load (${String(err)}); what it paints is left out` }),
    })),
    ...outlines.map((n) => ({ load: () => loadOutlinesOf(n), lost: (err: unknown) => fontLost(familyOf(err) ?? n.style?.fontFamily ?? 'a text face', err) })),
  ];
  return Promise.allSettled(loads.map((l) => l.load())).then((results) => {
    results.forEach((r, i) => { if (r.status === 'rejected') report(loads[i]!.lost(r.reason)); });
  });
}

/** Load the outlines of every face `n` is set in, rejecting where a registered face it asks for, or one such a request
 *  renders in, failed to load: `loadTextOutlines` resolves either way, as the text then outlines in another face, if any. */
async function loadOutlinesOf(n: SvgTextNode): Promise<void> {
  await loadTextOutlines(n);
  const failed = requestedFaces(n).flatMap((f) => [f, renderedFace(f)])
    .find((f) => outlineStatus(f.family, f.weight, f.style) === 'failed');
  if (failed) {
    const face = `${failed.family} ${failed.weight} ${failed.style}`;
    throw Object.assign(new Error(`the outlines of ${face} failed to load`), { family: failed.family });
  }
}

const familyOf = (err: unknown): string | undefined => (err instanceof Error && 'family' in err ? String(err.family) : undefined);

const fontLost = (family: string, err: unknown): RenderDiagnostic =>
  ({ kind: 'font', subject: family, message: `the font ${family} did not load (${String(err)}); its text is written without it` });
