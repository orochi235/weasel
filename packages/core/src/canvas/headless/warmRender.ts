/** `warmRender`: load what a synchronous headless render would otherwise draw as nothing. */
import { faceGeneration, warmFonts, type FontRequest } from '@weasel-js/font';
import type { DrawCommand } from '@weasel-js/renderer';
import {
  getImageBitmap, imageLoadsSettled, imageReadsDuring, isPaintKindKnown, paintDrawKindRegistry, warmPaintKinds,
} from '@weasel-js/renderer';
import { renderNeeds } from '../frame/renderNeeds';
import { reportCommandLosses, settleReporting, type RenderDiagnostic, type RenderDiagnosticSink } from './renderDiagnostics';
import { planPixelRender, type RasterRenderArgs } from './renderSceneToPixels';

/** What {@link warmRender} loads. */
export interface WarmRenderOptions<TData = unknown, TLayer extends string = string, TPose = unknown> {
  /** The render about to happen, as `renderSceneToPixels` or
   *  `RasterSession.render` will take it. Its commands are built the way the
   *  render builds them, and only the faces and paint kinds they draw with
   *  load. */
  render?: RasterRenderArgs<TData, TLayer, TPose>;
  /** Commands about to be drawn, read the same way as `render`'s. Both may be
   *  given; what either needs loads. */
  commands?: readonly DrawCommand[];
  /** Fonts to load in place of the ones derived — family names or single
   *  variants, as `warmFonts` takes them. */
  families?: readonly (string | FontRequest)[];
  /** Paint kinds to load in place of the ones derived, as `warmPaintKinds`
   *  takes them. */
  paintKinds?: readonly string[];
  /** With `render` or `commands`, hears what the last plan it made will draw without: a face or paint kind
   *  that failed to load, a kind nothing registered, a picture that did not load or is loading still,
   *  a shader program with no GLSL, a marker nothing registered. Given it, a
   *  failed load is reported here and does not reject. */
  report?: RenderDiagnosticSink;
}

/**
 * Load everything a synchronous render would otherwise draw as nothing — the
 * lazily registered font atlases, the paint kinds loaded on demand, and the
 * pictures its image nodes and image patterns draw — so that a
 * `renderSceneToPixels` or `RasterSession.render` issued after it resolves is
 * complete.
 *
 * Pass the render (`{ render: args }`) or its commands, and only what they
 * draw with loads: each face their text is set in, through the same
 * resolution the renderer does, each paint kind they name, and each picture.
 * A load of a picture they do not draw is never waited for. When a wait
 * loaded something, the render is planned again, since a painter may ask for
 * more once a face, a kind or a picture has arrived (an SVG its raster at the
 * size drawn), and what that plan asks for and was not waited for yet loads
 * too, until a plan asks for nothing new. Each face, kind and picture is
 * waited for once, so one that fails or that the image cache drops ends it.
 *
 * A rejection then means something this render needs failed to load. `families` and
 * `paintKinds` replace either derived list. A picture that fails to load does
 * not reject: the image painter draws it as failed. With `report`, what the
 * last plan draws without is reported instead of rejecting.
 *
 * With neither `render` nor `commands`, an omitted list loads everything
 * registered: every font family and every kind that has a loader — which
 * fails when any one of them does, and fetches what nothing draws.
 */
export function warmRender<TData, TLayer extends string, TPose>(
  opts: WarmRenderOptions<TData, TLayer, TPose> = {},
): Promise<void> {
  if (!opts.render && !opts.commands) {
    return Promise.all([warmFonts(opts.families), warmPaintKinds(opts.paintKinds)]).then(() => undefined);
  }
  let first: Plan;
  try {
    first = planOf(opts);
  } catch (err) {
    return Promise.reject(err);
  }
  return settlePlans(opts, first);
}

/** One plan of the render, and what drawing it loads. */
interface Plan {
  commands: readonly DrawCommand[];
  /** The pictures building it asked the cache for. */
  asked: readonly string[];
  fonts: readonly (string | FontRequest)[];
  kinds: readonly string[];
  /** Every picture it draws: `asked` and the image patterns' sources. */
  images: readonly string[];
}

/** Plan `opts`' render, starting the load of each picture it draws. */
function planOf<TData, TLayer extends string, TPose>(opts: WarmRenderOptions<TData, TLayer, TPose>): Plan {
  // Building an image node's commands starts its picture's load.
  const { value: planned, srcs: asked } = opts.render
    ? imageReadsDuring(() => planPixelRender(opts.render!).commands)
    : { value: [] as DrawCommand[], srcs: [] as readonly string[] };
  const commands = [...planned, ...(opts.commands ?? [])];
  const needs = renderNeeds(commands);
  const patterns = needs.images ?? [];
  for (const src of patterns) getImageBitmap(src);
  return {
    commands,
    asked,
    fonts: opts.families ?? needs.fonts,
    // A kind nothing registered draws nothing whether or not this waits.
    kinds: opts.paintKinds ?? needs.paintKinds.filter(isPaintKindKnown),
    images: [...new Set([...asked, ...patterns])],
  };
}

const fontKey = (f: string | FontRequest): string =>
  (typeof f === 'string' ? f : `${f.family}\u0000${f.weight ?? 400}\u0000${f.style ?? 'normal'}`);

/** What {@link settlePlans} has waited for, so nothing is waited for twice. */
interface Waited {
  fonts: Set<string>;
  kinds: Set<string>;
  /** Pictures whose first load was waited for. */
  loads: Set<string>;
  /** Pictures waited for again, for a raster at a new size or a load after the cache dropped them. */
  again: Set<string>;
}

/** The loads that failed, each as it is reported, for the plan that still needs it. */
interface Failed {
  fonts: Map<string, RenderDiagnostic>;
  kinds: Map<string, RenderDiagnostic>;
}

/** Wait for what `plan` draws, planning again after a wait that loaded something, until a plan asks for nothing that
 *  was not waited for; then report what that last plan draws without. */
async function settlePlans<TData, TLayer extends string, TPose>(
  opts: WarmRenderOptions<TData, TLayer, TPose>, first: Plan,
): Promise<void> {
  const waited: Waited = { fonts: new Set(), kinds: new Set(), loads: new Set(), again: new Set() };
  const failed: Failed = { fonts: new Map(), kinds: new Map() };
  let plan = first;
  while (await waitForNew(plan, waited, failed, opts.report) && opts.render) plan = planOf(opts);
  const { report } = opts;
  if (!report) return;
  reportCommandLosses(plan.commands, plan.asked, report);
  for (const f of plan.fonts) { const d = failed.fonts.get(fontKey(f)); if (d) report(d); }
  for (const k of plan.kinds) { const d = failed.kinds.get(k); if (d) report(d); }
}

/** Wait for what `plan` needs that `waited` does not hold yet. Answers whether that loaded anything, which may change
 *  what a plan made now asks for. */
async function waitForNew(plan: Plan, waited: Waited, failed: Failed, report: RenderDiagnosticSink | undefined): Promise<boolean> {
  const fonts = plan.fonts.filter((f) => !waited.fonts.has(fontKey(f)));
  const kinds = plan.kinds.filter((k) => !waited.kinds.has(k));
  const loads = plan.images.filter((src) => !waited.loads.has(src));
  const again = plan.images.filter((src) => waited.loads.has(src) && !waited.again.has(src));
  if (fonts.length + kinds.length + loads.length + again.length === 0) return false;
  for (const f of fonts) waited.fonts.add(fontKey(f));
  for (const k of kinds) waited.kinds.add(k);
  for (const src of loads) waited.loads.add(src);
  const faces = faceGeneration();
  const kindsAt = paintDrawKindRegistry.getVersion();
  const [, , loaded, reloaded] = await Promise.all([
    loadFonts(fonts, failed.fonts, report),
    loadKinds(kinds, failed.kinds, report),
    imageLoadsSettled(loads),
    // Only a picture that had something in flight counts as waited for again.
    Promise.all(again.map(async (src) => {
      const n = await imageLoadsSettled([src]);
      if (n > 0) waited.again.add(src);
      return n;
    })).then((ns) => ns.reduce((a, b) => a + b, 0)),
  ]);
  return loaded > 0 || reloaded > 0
    || (fonts.length > 0 && faceGeneration() !== faces)
    || (kinds.length > 0 && paintDrawKindRegistry.getVersion() !== kindsAt);
}

/** Load `fonts`; with `report`, a face that fails goes to `failed` rather than rejecting. */
function loadFonts(
  fonts: readonly (string | FontRequest)[], failed: Map<string, RenderDiagnostic>, report: RenderDiagnosticSink | undefined,
): Promise<void> {
  if (!report) return warmFonts(fonts);
  return settleReporting(fonts, (f) => warmFonts([f]), (f, err) => {
    const family = typeof f === 'string' ? f : f.family;
    return { kind: 'font', subject: family, message: `the font ${family} did not load (${String(err)}); its text is left out` };
  }, (d, f) => failed.set(fontKey(f), d));
}

/** Load `kinds`; with `report`, a kind that fails goes to `failed` rather than rejecting. */
function loadKinds(
  kinds: readonly string[], failed: Map<string, RenderDiagnostic>, report: RenderDiagnosticSink | undefined,
): Promise<void> {
  if (!report) return warmPaintKinds(kinds);
  return settleReporting(kinds, (k) => warmPaintKinds([k]), (k, err) => (
    { kind: 'paint-kind', subject: k, message: `the paint kind "${k}" did not load (${String(err)}); what it paints is left out` }
  ), (d, k) => failed.set(k, d));
}
