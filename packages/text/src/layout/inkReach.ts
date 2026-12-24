/**
 * How far what paints a laid-out text can reach from its pens, for a box that must hold all of it: the glyphs'
 * outlines and the decoration rules, read from where the painter reads them.
 */
import { outlineStatus } from '@weasel-js/font';
import { boundsOfPaths, pathFromD } from '@weasel-js/geom';
import type { ResolvedRun } from '../runs/resolveRuns';
import { emboldenGlyphD } from '../syntheticBold';
import { SYNTHETIC_ITALIC_RADIANS } from '../syntheticItalic';
import { DECORATION_KINDS, decorationRule } from './decorationMetrics';
import type { PlacedGlyph } from './layoutRuns';
import { faceOutlineD, runFaces } from './paintRuns';

/** A box about a glyph's pen on the baseline, y down. */
export interface InkReach { left: number; top: number; right: number; bottom: number }

// Keyed by the outline data itself, so a face registered again cannot serve another's box.
const CACHE_LIMIT = 4096;
const boxes = new Map<string, InkReach | null>();

function boxOf(d: string): InkReach | null {
  let box = boxes.get(d);
  if (box !== undefined) return box;
  const b = boundsOfPaths([pathFromD(d)]);
  box = b && { left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height };
  if (boxes.size >= CACHE_LIMIT) boxes.clear();
  boxes.set(d, box);
  return box;
}

/**
 * The box of `g`'s outline as the outline tier draws it before the glyph's turn, in ems about its pen, whichever tier
 * draws it now; `null` when it has none. Never starts a face's load: no outline draws until one lands, which moves
 * `faceGeneration`.
 */
export function outlineReach(g: PlacedGlyph): InkReach | null {
  const { family, weight, style } = g.resolved.resolved;
  if (!g.shaped && outlineStatus(family, weight, style) !== 'ready') return null;
  const d = faceOutlineD(g);
  if (d === null) return null;
  const box = boxOf(emboldenGlyphD(d, g.resolved)?.d ?? d);
  if (box === null) return null;
  // Always the caller's own: its fields are writable, and the cache's box serves every glyph of this outline.
  if (!g.resolved.synthetic.italic) return { ...box };
  const shear = Math.tan(SYNTHETIC_ITALIC_RADIANS);
  return { ...box, left: box.left - box.bottom * shear, right: box.right - box.top * shear };
}

/** How far each run's decoration rules reach above and below its baseline, y down; `null` for a run with none. */
export function ruleReaches(runs: readonly ResolvedRun[]): readonly ({ top: number; bottom: number } | null)[] {
  if (!runs.some((r) => DECORATION_KINDS.some((kind) => r[kind]))) return runs.map(() => null);
  const faceOf = runFaces(runs);
  return runs.map((r, i) => {
    let top = Infinity, bottom = -Infinity;
    for (const kind of DECORATION_KINDS) {
      if (!r[kind]) continue;
      const { y0, y1 } = decorationRule(kind, 0, r.fontSize, faceOf(i));
      top = Math.min(top, y0, y1);
      bottom = Math.max(bottom, y0, y1);
    }
    return top <= bottom ? { top, bottom } : null;
  });
}
