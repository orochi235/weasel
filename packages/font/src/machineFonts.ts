/**
 * The families a machine has installed, found by measuring rather than shipped: each one named is enrolled with
 * `registerCanvasFont` and rasterized from whatever the browser holds. `document.fonts.check` cannot settle whether
 * a family is installed: it answers true for a family the FontFaceSet does not hold, installed or not.
 */

import { listCanvasFonts, registerCanvasFont } from './dynamic/dynamicAtlas';
import { enableLocalFontOutlines } from './outline/localFonts';
import { listFontOutlines, unregisterFontOutlines } from './outline/outlineRegistry';

/** A family worth looking for on a machine, and the kind of face it is, for grouping in a menu. */
export interface FontCandidate {
  readonly family: string;
  readonly genre: 'sans' | 'serif' | 'mono' | 'display' | 'script';
}

/** The families that ship with macOS, Windows, or both, in menu order: `registerAvailableFonts`' default. */
export const MACHINE_FONT_CANDIDATES: readonly FontCandidate[] = [
  { family: 'Helvetica', genre: 'sans' },
  { family: 'Arial', genre: 'sans' },
  { family: 'Verdana', genre: 'sans' },
  { family: 'Trebuchet MS', genre: 'sans' },
  { family: 'Futura', genre: 'sans' },
  { family: 'Georgia', genre: 'serif' },
  { family: 'Times New Roman', genre: 'serif' },
  { family: 'Palatino', genre: 'serif' },
  { family: 'Baskerville', genre: 'serif' },
  { family: 'Courier New', genre: 'mono' },
  { family: 'Menlo', genre: 'mono' },
  { family: 'Consolas', genre: 'mono' },
  { family: 'Impact', genre: 'display' },
  { family: 'Copperplate', genre: 'display' },
  { family: 'Papyrus', genre: 'display' },
  { family: 'Brush Script MT', genre: 'script' },
  { family: 'Comic Sans MS', genre: 'script' },
  { family: 'Chalkboard SE', genre: 'script' },
];

const PROBE_TEXT = 'mmmmmmmmmmlli WQ@#';
const PROBE_GENERICS = ['monospace', 'serif', 'sans-serif'] as const;

function probeContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  try {
    return document.createElement('canvas').getContext('2d');
  } catch {
    return null;
  }
}

function probeWidth(ctx: CanvasRenderingContext2D, font: string): number {
  ctx.font = font;
  return ctx.measureText(PROBE_TEXT).width;
}

/**
 * Whether `family` is installed. Text set in `"family", generic` measures as the generic alone when the family is
 * absent, so it is installed when it differs from any of the generics. Comparing against more than one covers a
 * family that is itself a generic's default (Helvetica as macOS's `sans-serif`). The name is quoted because an
 * unquoted multi-word name is an invalid font, which canvas ignores. Anything unexpected reads as "not installed".
 */
function isInstalled(ctx: CanvasRenderingContext2D, baselines: readonly number[], family: string): boolean {
  try {
    return PROBE_GENERICS.some((generic, i) => probeWidth(ctx, `72px "${family}", ${generic}`) !== baselines[i]);
  } catch {
    return false;
  }
}

/** The families of `families` the machine has installed, in the order given; none where there is no canvas to
 *  measure text with. */
export function installedFamiliesIn(families: readonly string[]): string[] {
  const ctx = probeContext();
  if (!ctx) return [];
  let baselines: number[];
  try {
    baselines = PROBE_GENERICS.map((generic) => probeWidth(ctx, `72px ${generic}`));
  } catch {
    return [];
  }
  return families.filter((family) => isInstalled(ctx, baselines, family));
}

/** The families {@link registerAvailableFonts} enrolled, in the order given, and the release of their holds. */
export interface AvailableFonts {
  readonly families: readonly string[];
  dispose(): void;
}

/**
 * Enroll each candidate the machine has installed with `registerCanvasFont`, {@link MACHINE_FONT_CANDIDATES}
 * unless `candidates` names others. A font menu reads the set from `listCanvasFonts()`; `dispose` releases the holds.
 */
export function registerAvailableFonts(
  candidates: readonly Pick<FontCandidate, 'family'>[] = MACHINE_FONT_CANDIDATES,
): AvailableFonts {
  const families = installedFamiliesIn(candidates.map((c) => c.family));
  const holds = families.map((family) => registerCanvasFont(family));
  return { families, dispose: () => { for (const release of holds.splice(0)) release(); } };
}

/**
 * Upgrade the families enrolled with `registerCanvasFont` from sampled distance fields to real outlines, read from
 * the font files through `queryLocalFonts`: Chromium only, behind a permission the user grants from a gesture.
 * Resolves the families that gained outlines; rejects where the API is absent or the user refuses.
 */
export async function enableMachineFontOutlines(): Promise<readonly string[]> {
  const { families: enabled } = await enableLocalFontOutlines({ families: explicitFamilies() });
  return enabled;
}

/** The families a `registerCanvasFont` call enrolled, leaving out those the `'canvas'` fallback policy enrolled on a
 *  miss, whose enrollment can lapse. */
function explicitFamilies(): string[] {
  return listCanvasFonts().flatMap((f) => (f.enrollment === 'explicit' ? [f.family] : []));
}

/** Return the families enrolled with `registerCanvasFont` to distance fields: every outline face registered for
 *  one, at whatever weight the local-font indexer filed it (a Semilight face at 350, say). */
export function disableMachineFontOutlines(): void {
  const enrolled = new Set(explicitFamilies());
  for (const { family, weight, style } of listFontOutlines()) {
    if (enrolled.has(family)) unregisterFontOutlines(family, { weight, style });
  }
}
