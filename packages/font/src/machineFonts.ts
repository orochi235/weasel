/**
 * The families a machine has installed, found by measuring rather than shipped: each one named is enrolled with
 * `registerCanvasFont` and rasterized from whatever the browser holds. `document.fonts.check` cannot settle whether
 * a family is installed: it answers true for a family the FontFaceSet does not hold, installed or not.
 */

import { listCanvasFonts, registerCanvasFont } from './dynamic/dynamicAtlas';
import { createCanvas2D } from './dynamic/canvas2d';
import { namedFamilyCss } from './cssFamily';
import { familyKeys, loadedFamilyKeys } from './dynamic/fontLoads';
import { registerLocalFontOutlines, type HeldLocalFontOutlines } from './outline/registering/localFonts';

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

const PROBE_SAMPLES = [
  'RGQta@', 'ΕλΩ', 'ЖдЯ', 'אבש', 'عرب', 'देव', 'বাংলা', 'தமிழ்', 'ภาษา', 'かなカナ', '骨直返', '한글',
];
const PROBE_GENERICS = ['monospace', 'serif', 'sans-serif'] as const;
const PROBE_WIDTH = 256;
const PROBE_HEIGHT = 96;

type ProbeContext = NonNullable<ReturnType<typeof createCanvas2D>>['context'];

function probeContext(): ProbeContext | null {
  try {
    return createCanvas2D(PROBE_WIDTH, PROBE_HEIGHT)?.context ?? null;
  } catch {
    return null;
  }
}

interface ProbeCandidate {
  readonly family: string;
  readonly css: string;
}

function fontProbe(ctx: ProbeContext) {
  const widths = new Map<string, number>();
  const bitmaps = new Map<string, Uint8ClampedArray>();
  const font = (css: string): void => { ctx.font = `36px ${css}`; };

  function width(css: string, sample: string): number {
    const key = JSON.stringify([css, sample]);
    const cached = widths.get(key);
    if (cached !== undefined) return cached;
    font(css);
    const measured = ctx.measureText(sample).width;
    widths.set(key, measured);
    return measured;
  }

  function bitmap(css: string, sample: string): Uint8ClampedArray {
    const key = JSON.stringify([css, sample]);
    const cached = bitmaps.get(key);
    if (cached) return cached;
    font(css);
    ctx.clearRect(0, 0, PROBE_WIDTH, PROBE_HEIGHT);
    ctx.fillText(sample, 8, 56);
    const { data } = ctx.getImageData(0, 0, PROBE_WIDTH, PROBE_HEIGHT);
    bitmaps.set(key, data);
    return data;
  }

  function sameInk(a: string, b: string, sample: string): boolean {
    const first = bitmap(a, sample);
    const second = bitmap(b, sample);
    return first.length === second.length && first.every((value, i) => value === second[i]);
  }

  return {
    isInstalled({ css }: ProbeCandidate): boolean {
      try {
        return PROBE_GENERICS.some((generic) => PROBE_SAMPLES.some((sample) => {
          const stack = `${css}, ${generic}`;
          return width(stack, sample) !== width(generic, sample) || !sameInk(stack, generic, sample);
        }));
      } catch {
        return false;
      }
    },
    isAlias(a: ProbeCandidate, b: ProbeCandidate): boolean {
      try {
        return PROBE_SAMPLES.every((sample) => sameInk(`${a.css}, serif`, `${b.css}, serif`, sample));
      } catch {
        return false;
      }
    },
  };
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
 *  would measure the web font, and the family is the app's own, registered by its own path. A font that has no
 *  glyphs in the sampled scripts cannot be detected. */
export function installedFamiliesIn(families: readonly string[]): string[] {
  const ctx = probeContext();
  if (!ctx) return [];
  const web = webFontKeys();
  const candidates = families
    .filter((family) => !familyKeys(family).some((key) => web.has(key)))
    .map((family) => ({ family, css: namedFamilyCss(family) }))
    .filter(({ css }) => css !== '');
  const probe = fontProbe(ctx);
  const installed = candidates.filter(probe.isInstalled);
  return installed.filter((candidate, i) =>
    !installed.some((later, j) => j > i && probe.isAlias(candidate, later)),
  ).map(({ family }) => family);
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
  if (generation !== outlineGeneration) {
    held.release();
    return [];
  }
  machineOutlineReleases.push(held.release);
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
