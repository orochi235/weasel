/** What a headless render or an export draws short of what it was asked for, and why. */
import type { DrawCommand } from '@weasel-js/renderer';
import { getProgramSource, imageStatus, isPaintKindKnown } from '@weasel-js/renderer';
import { markerKeyOf, markerOf } from '@weasel-js/stroke';
import { renderNeeds } from '../frame/renderNeeds';

/**
 * What a render lost: a picture that did not load (`image`), a face that did
 * not (`font`), a paint kind nothing registered or that failed to load
 * (`paint-kind`), a shader program with no source the target draws
 * (`shader`), a stroke's marker head nothing registered (`marker`), or
 * anything else a format cannot hold (`unsupported`).
 */
export type RenderDiagnosticKind = 'image' | 'font' | 'paint-kind' | 'shader' | 'marker' | 'unsupported';

/** One thing a render drew without, or drew in part. */
export interface RenderDiagnostic {
  readonly kind: RenderDiagnosticKind;
  /** What it names: the picture's source, the font family, the paint kind's, program's or marker's id, or what a format could not hold. */
  readonly subject: string;
  /** A sentence saying what was left out, for a person to read. */
  readonly message: string;
}

/** Hears each {@link RenderDiagnostic} as it is found. */
export type RenderDiagnosticSink = (diagnostic: RenderDiagnostic) => void;

/** The diagnostic for a picture at `src` that did not load. */
export const imageDiagnostic = (src: string): RenderDiagnostic =>
  ({ kind: 'image', subject: src, message: `the picture ${src} did not load; it is drawn as a placeholder` });

/** The diagnostic for a picture at `src` that was still loading when it was drawn. */
export const imageLoadingDiagnostic = (src: string): RenderDiagnostic =>
  ({ kind: 'image', subject: src, message: `the picture ${src} had not loaded when it was drawn; it is drawn as a placeholder` });

/**
 * Report what `commands` will draw without when a WebGL2 renderer draws them:
 * each paint kind nothing registered or loads, each image pattern and each of
 * `images`, the pictures building them asked for, that failed to load or is
 * loading still,
 * each shader program with no GLSL source, and each marker a stroke names
 * that nothing registered.
 */
export function reportCommandLosses(commands: readonly DrawCommand[], images: readonly string[], report: RenderDiagnosticSink): void {
  const needs = renderNeeds(commands);
  for (const kind of needs.paintKinds) {
    if (!isPaintKindKnown(kind)) {
      report({ kind: 'paint-kind', subject: kind, message: `no paint kind "${kind}" is registered; what it paints is left out` });
    }
  }
  for (const src of new Set([...(needs.images ?? []), ...images])) {
    const status = imageStatus(src);
    if (status === 'error') report(imageDiagnostic(src));
    else if (status === 'loading') report(imageLoadingDiagnostic(src));
  }
  for (const id of shaderPrograms(commands)) {
    if (!getProgramSource(id)?.glsl) {
      report({ kind: 'shader', subject: id, message: `the shader program "${id}" has no GLSL source; what it draws is left out` });
    }
  }
  for (const key of unknownMarkerKeys(commands)) {
    report({ kind: 'marker', subject: key, message: `no marker "${key}" is registered; the heads it names are left out` });
  }
}

function unknownMarkerKeys(commands: readonly DrawCommand[], out = new Set<string>()): Set<string> {
  for (const c of commands) {
    if (c.kind === 'group') unknownMarkerKeys(c.children, out);
    else if (c.kind === 'path' && c.stroke) {
      for (const ref of [c.stroke.markerStart, c.stroke.markerMid, c.stroke.markerEnd]) {
        if (ref !== undefined && markerOf(ref) === undefined) out.add(markerKeyOf(ref));
      }
    }
  }
  return out;
}

function shaderPrograms(commands: readonly DrawCommand[], out = new Set<string>()): Set<string> {
  for (const c of commands) {
    if (c.kind === 'group') {
      for (const effect of c.effects ?? []) out.add(effect.program.id);
      shaderPrograms(c.children, out);
    } else if (c.kind === 'shader') out.add(c.program.id);
  }
  return out;
}

/** Wait for `load` of each of `items`, reporting the ones that fail, by throwing or rejecting, through `diagnose` rather
 *  than failing. `report` hears the item beside its diagnostic. */
export async function settleReporting<T>(
  items: readonly T[], load: (item: T) => Promise<unknown>, diagnose: (item: T, err: unknown) => RenderDiagnostic,
  report: (diagnostic: RenderDiagnostic, item: T) => void,
): Promise<void> {
  const results = await Promise.allSettled(items.map(async (item) => load(item)));
  results.forEach((r, i) => { if (r.status === 'rejected') report(diagnose(items[i]!, r.reason), items[i]!); });
}
