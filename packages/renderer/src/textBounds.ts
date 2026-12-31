import { mat3, type GlMat3 } from '@weasel-js/geom';
import type { DrawCommand, TextDrawCommand, TextLayerDrawCommand } from './DrawCommand';
import { PX_WIDTH_TOLERANCE } from '@weasel-js/stroke';
import { screenBox, strokeReachDrawn, type ScreenBox } from './paintedBounds';
import { laidOutText, refreshTextForLayout } from './textLayout';
import { paintDrawKindRegistry } from './paintKinds';
import {
  glyphTurn, inksCell, outlineReach, ruleReaches, SYNTHETIC_ITALIC_RADIANS, textEngineGeneration, type PlacedGlyph,
} from '@weasel-js/text';
import { createPart } from '@weasel-js/registry';
import { faceGeneration, isFontPending } from '@weasel-js/font';
import { outlineGeneration } from './cache/outlineGeneration';

/**
 * How far past a glyph's advance cell its box reaches at least, in ems of its
 * own size: beside it, above its baseline and below it. A floor for a glyph
 * whose ink is not known yet, in a face still loading;
 * {@link textBox} reads the rest from what paints.
 */
export const TEXT_INK_EM = { side: 0.5, above: 1.5, below: 1 } as const;

/**
 * A screen-space box enclosing every pixel `cmd` can paint under `m`: each
 * laid-out glyph's advance cell grown by {@link TEXT_INK_EM}, its atlas record
 * and its outline, grown by how far its run's outline stroke reaches and
 * turned with the glyph, and its run's decoration rules. A glyph `cmd.inkCells`
 * leaves out has no part in it. `null` for text that lays out no glyph it can
 * paint.
 */
export function textBox(cmd: TextDrawCommand, m: GlMat3): ScreenBox | null {
  const { laid, dx, dy } = laidOutText(cmd);
  const scale = mat3.meanScaleOf(m), least = mat3.minScaleOf(m);
  // Each glyph's own size snaps the scale its `{ px }` outline is drawn at, so the farthest any snaps to counts.
  const reach = cmd.runs.map((r) => (r.stroke ? strokeReachDrawn(r.stroke, scale, least, (px) => px + PX_WIDTH_TOLERANCE) : 0));
  const rules = ruleReaches(cmd.runs);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  /** The cells on the lines before this one. */
  let before = 0;
  for (const line of laid.lines) {
    const first = before;
    before += line.glyphs.length;
    for (const g of line.glyphs) {
      if (!inksCell(cmd.inkCells, first + g.cell)) continue;
      const { l, t, r, b } = glyphReach(g, reach[g.run] ?? 0);
      const rule = rules[g.run];
      if (rule) {
        // A rule runs along the pen's step, which tracking can carry past the glyph, and does not turn with it.
        minX = Math.min(minX, g.x, g.x + g.step);
        maxX = Math.max(maxX, g.x, g.x + g.step);
        minY = Math.min(minY, g.baselineY + rule.top);
        maxY = Math.max(maxY, g.baselineY + rule.bottom);
      }
      const [cos, sin] = glyphTurn(g.rotate);
      for (let k = 0; k < 4; k++) {
        const cx = k === 0 || k === 3 ? l : r, cy = k < 2 ? t : b;
        const x = g.x + cx * cos - cy * sin, y = g.baselineY + cx * sin + cy * cos;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (minX === Infinity) return null;
  return screenBox(minX + dx, minY + dy, maxX + dx, maxY + dy, m);
}

/** The box about `g`'s pen, before its turn, that holds its ink on any tier under a stroke reaching `out`. */
function glyphReach(g: PlacedGlyph, out: number): { l: number; t: number; r: number; b: number } {
  const em = g.fontSize;
  let l = -TEXT_INK_EM.side * em, r = Math.max(g.advance, g.step) + TEXT_INK_EM.side * em;
  let t = -TEXT_INK_EM.above * em, b = TEXT_INK_EM.below * em;
  if (g.glyph && g.metrics.size > 0) {
    const units = em / g.metrics.size;
    const top = (g.glyph.yoffset - g.metrics.base) * units;
    const bottom = top + g.glyph.height * units;
    const italic = Math.max(Math.abs(top), Math.abs(bottom)) * Math.tan(SYNTHETIC_ITALIC_RADIANS);
    l = Math.min(l, g.glyph.xoffset * units - italic);
    r = Math.max(r, (g.glyph.xoffset + g.glyph.width) * units + italic);
    t = Math.min(t, top);
    b = Math.max(b, bottom);
  }
  const ink = outlineReach(g);
  if (ink) {
    l = Math.min(l, ink.left * em);
    r = Math.max(r, ink.right * em);
    t = Math.min(t, ink.top * em);
    b = Math.max(b, ink.bottom * em);
  }
  return { l: l - out, t: t - out, r: r + out, b: b + out };
}

const IDENTITY = mat3.identity();
/** Each stroke-free layer's box in its own space, `null` for one painting nothing, with the face and text
 *  engine generations and the latest refill of its texts it was laid out under. */
const layerBoxPart = createPart(
  (_texts: readonly TextDrawCommand[]): { generation: string; refill: number; box: ScreenBox | null } => (
    { generation: '', refill: -1, box: null }
  ),
);

let refills = 0;
const refilledAt = new WeakMap<TextDrawCommand, number>();

export function textRefillOf(cmd: TextDrawCommand): number {
  return refills === 0 ? 0 : refilledAt.get(cmd) ?? 0;
}

/** Record that `cmd` was rewritten in place, so a layer holding it is measured again. */
export function noteTextRefill(cmd: TextDrawCommand): void {
  refilledAt.set(cmd, ++refills);
}

/** The text commands each command list draws, nested groups and layers included: read once per list, as a
 *  retained group reads its children. */
const textsOf = createPart((cmds: readonly DrawCommand[]): readonly TextDrawCommand[] => {
  const out: TextDrawCommand[] = [];
  collectTexts(cmds, out);
  return out;
});
const latestPart = createPart((_cmds: readonly DrawCommand[]) => ({ checked: -1, latest: 0 }));

/** The latest in-place refill (`textCommandFromRunsInto`) of any text `cmds` draw, 0 for none. Two answers that
 *  differ mean their pixels may too, though the list and every command in it are the same objects. */
export function latestTextRefillIn(cmds: readonly DrawCommand[]): number {
  if (refills === 0) return 0;
  const part = latestPart(cmds);
  if (part.checked !== refills) {
    let latest = 0;
    for (const t of textsOf(cmds)) latest = Math.max(latest, refilledAt.get(t) ?? 0);
    part.checked = refills;
    part.latest = latest;
  }
  return part.latest;
}

function collectTexts(cmds: readonly DrawCommand[], out: TextDrawCommand[]): void {
  for (const cmd of cmds) {
    if (cmd.kind === 'text') out.push(cmd);
    else if (cmd.kind === 'text-layer') for (const text of cmd.texts) out.push(text);
    else if (cmd.kind === 'group') collectTexts(cmd.children, out);
  }
}

function layerBoxOf(texts: readonly TextDrawCommand[]): ScreenBox | null {
  const generation = `${outlineGeneration()}:${paintDrawKindRegistry.getVersion()}`;
  const refill = latestTextRefillIn(texts);
  const part = layerBoxPart(texts);
  if (part.generation !== generation || part.refill !== refill) {
    for (const text of texts) refreshTextForLayout(text);
    part.box = texts.some((text) => text.runs.some((run) => run.stroke !== undefined))
      ? null : unionOf(texts, IDENTITY);
    part.generation = generation;
    part.refill = refill;
  }
  return part.box;
}

/**
 * {@link textBox} for every text of a layer. A layer whose runs carry no
 * stroke keeps its box in its own space, so a moving transform maps four
 * corners rather than laying the layer out again.
 */
export function textLayerBox(cmd: TextLayerDrawCommand, m: GlMat3): ScreenBox | null {
  const texts = cmd.texts;
  const local = layerBoxOf(texts);
  if (texts.some((t) => t.runs.some((r) => r.stroke !== undefined))) return unionOf(texts, m);
  return local && screenBox(local.minX, local.minY, local.maxX, local.maxY, m);
}

/** Each stroke-free text's box in its own space, and what it was laid out under, as {@link layerBoxPart} keeps a
 *  layer's. */
const ownBoxPart = createPart(
  (_cmd: TextDrawCommand): { generation: number; refill: number; stroked: boolean; box: ScreenBox | null } => (
    { generation: -1, refill: -1, stroked: false, box: null }
  ),
);

/**
 * {@link textBox} for a cull: `null` also while a face `cmd` is set in is loading, since the box it lays out to until
 * then is another face's. The box of text with no stroke is kept, so a moving transform maps four corners.
 */
export function settledTextBox(cmd: TextDrawCommand, m: GlMat3): ScreenBox | null {
  refreshTextForLayout(cmd);
  const generation = faceGeneration() + textEngineGeneration();
  const refill = textRefillOf(cmd);
  const part = ownBoxPart(cmd);
  // A face still loading may settle with no move of the generation, by failing.
  if (part.box === null || part.generation !== generation || part.refill !== refill) {
    part.stroked = cmd.runs.some((r) => r.stroke !== undefined);
    part.box = facesPending(cmd) ? null : textBox(cmd, IDENTITY);
    part.generation = generation;
    part.refill = refill;
  }
  const b = part.box;
  // A stroke's reach can depend on the scale it is drawn at.
  return b && part.stroked ? textBox(cmd, m) : b && screenBox(b.minX, b.minY, b.maxX, b.maxY, m);
}

const facesPending = (cmd: TextDrawCommand): boolean => cmd.runs.some((r) => isFontPending(r.fontFamily, r.fontWeight, r.fontStyle));

function unionOf(texts: readonly TextDrawCommand[], m: GlMat3): ScreenBox | null {
  let out: ScreenBox | null = null;
  for (const t of texts) {
    const b = textBox(t, m);
    if (b === null) continue;
    out = out === null ? { ...b } : {
      minX: Math.min(out.minX, b.minX), minY: Math.min(out.minY, b.minY),
      maxX: Math.max(out.maxX, b.maxX), maxY: Math.max(out.maxY, b.maxY),
    };
  }
  return out;
}

export function hasPendingTextFaces(cmds: readonly DrawCommand[]): boolean {
  return textsOf(cmds).some(facesPending);
}
