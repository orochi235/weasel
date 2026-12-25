/**
 * The families a machine has installed, found by measuring rather than shipped: each one named is enrolled with
 * `registerCanvasFont` and rasterized from whatever the browser holds. `document.fonts.check` cannot settle whether
 * a family is installed: it answers true for a family the FontFaceSet does not hold, installed or not.
 */

import { listCanvasFonts, registerCanvasFont } from './dynamic/dynamicAtlas';
import { cssFamilyName } from './cssFamily';
import { familyKeys, loadedFamilyKeys } from './dynamic/fontLoads';
import { registerLocalFontOutlines, type HeldLocalFontOutlines } from './outline/localFonts';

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
/** Glyphs whose shapes tell metric-compatible families apart (Helvetica's and Arial's R, G, t and a differ). */
const SHAPE_TEXT = 'RGQta@';
const SHAPE_WIDTH = 200;
const SHAPE_HEIGHT = 48;

function probeContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = SHAPE_WIDTH;
    canvas.height = SHAPE_HEIGHT;
    return canvas.getContext('2d');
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
 * family that is itself a generic's default (Helvetica as macOS's `sans-serif`). The name is written as the canvas
 * tier writes it ({@link cssFamilyName}), since an invalid font, such as a quote left unescaped, is one canvas
 * ignores, keeping the last font set. Anything unexpected reads as "not installed".
 */
function isInstalled(ctx: CanvasRenderingContext2D, baselines: readonly number[], family: string): boolean {
  try {
    return PROBE_GENERICS.some((generic, i) => probeWidth(ctx, `72px ${cssFamilyName(family)}, ${generic}`) !== baselines[i]);
  } catch {
    return false;
  }
}

/** A hash of the pixels `family` draws {@link SHAPE_TEXT} with, or null where they cannot be read. */
function shapeOf(ctx: CanvasRenderingContext2D, family: string): number | null {
  try {
    ctx.clearRect(0, 0, SHAPE_WIDTH, SHAPE_HEIGHT);
    ctx.font = `36px ${cssFamilyName(family)}, serif`;
    ctx.fillText(SHAPE_TEXT, 2, 38);
    const { data } = ctx.getImageData(0, 0, SHAPE_WIDTH, SHAPE_HEIGHT);
    let hash = 0x811c9dc5;
    for (let i = 3; i < data.length; i += 4) hash = Math.imul(hash ^ data[i]!, 0x01000193);
    return hash >>> 0;
  } catch {
    return null;
  }
}

/**
 * `families` less each one that draws the same pixels as a family listed after it. A browser draws a family it maps to
 * another (Chromium on Windows draws Helvetica as Arial) exactly as that family, so the two cannot both be real; the
 * later one is kept, so a list names an alias before the family it is commonly drawn as.
 */
function withoutAliases(ctx: CanvasRenderingContext2D, families: readonly string[]): string[] {
  const shapes = families.map((family) => shapeOf(ctx, family));
  return families.filter((_, i) => shapes[i] === null || !shapes.includes(shapes[i]!, i + 1));
}

/** The caseless keys of every family the document's font set (`document.fonts`, or a worker's `self.fonts`) holds a
 *  face for. */
function webFontKeys(): Set<string> {
  const fonts = typeof document === 'undefined'
    ? (globalThis as { fonts?: FontFaceSet }).fonts
    : document.fonts;
  const keys = new Set<string>();
  try {
    fonts?.forEach?.((face) => { for (const key of loadedFamilyKeys(face.family)) keys.add(key); });
  } catch {
    // A font set that cannot be read holds nothing to leave out.
  }
  return keys;
}

/** The families of `families` the machine has installed, in the order given; none where there is no canvas to
 *  measure text with. A family the browser draws as another listed after it is left out, as that family's alias.
 *  A family the document's font set holds a face for is left out too, even where the machine also has it: the probe
 *  would measure the web font, and the family is the app's own, registered by its own path. */
export function installedFamiliesIn(families: readonly string[]): string[] {
  const ctx = probeContext();
  if (!ctx) return [];
  const web = webFontKeys();
  const candidates = web.size === 0 ? families : families.filter((family) => !familyKeys(family).some((key) => web.has(key)));
  let baselines: number[];
  try {
    baselines = PROBE_GENERICS.map((generic) => probeWidth(ctx, `72px ${generic}`));
  } catch {
    return [];
  }
  return withoutAliases(ctx, candidates.filter((family) => isInstalled(ctx, baselines, family)));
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
  const generation = outlineGeneration;
  const held = await holdMachineFontOutlines();
  // Switched off while the permission or the font files were awaited: the faces are not kept.
  if (generation !== outlineGeneration) held.release();
  else machineOutlineReleases.push(held.release);
  return held.result.families;
}

/** Request machine-font outlines and keep them registered until this caller releases its hold. */
export function holdMachineFontOutlines(): Promise<HeldLocalFontOutlines> {
  return registerLocalFontOutlines({ families: explicitFamilies() }, true);
}

/** The releases of the faces each {@link enableMachineFontOutlines} call registered. */
const machineOutlineReleases: (() => void)[] = [];
/** Moved on by each {@link disableMachineFontOutlines}, so an enable still pending when it ran keeps nothing. */
let outlineGeneration = 0;

/** The families a `registerCanvasFont` call enrolled, leaving out those the `'canvas'` fallback policy enrolled on a
 *  miss, whose enrollment can lapse. */
function explicitFamilies(): string[] {
  return listCanvasFonts().flatMap((f) => (f.enrollment === 'explicit' ? [f.family] : []));
}

/** Return the families {@link enableMachineFontOutlines} upgraded to distance fields: every outline face it
 *  registered that nothing else holds, including those of a call still pending, which it releases when it resolves.
 *  A face the app or `enableLocalFontOutlines` registered stays. */
export function disableMachineFontOutlines(): void {
  outlineGeneration++;
  for (const release of machineOutlineReleases.splice(0)) release();
}
