import { isSolidPaint } from '@weasel-js/paint';
import { DEG_TO_RAD, lerp, mat3, rotateAboutPoint } from '@weasel-js/geom';
import {
  colorPageTextureId, sharpColorPageTextureId, sharperColorGlyph, syncColorPageTexture, syncSharpColorPageTexture,
  DYNAMIC_PAGE_SIZE as PAGE_SIZE,
} from '@weasel-js/font';
import type { LaidOutGroup, LaidOutQuad } from '@weasel-js/text';
import type { BatchCut } from '../batchClip';
import { deviceScaleOf, type DrawContext } from './drawContext';
import { enterUncut, leaveUncut } from './clip';
import { flushBatch } from './flushBatch';
import { solidColor, stageColorGlyphs } from './batch';
import { stretchOf } from './modelScale';

/**
 * Stage one group of color glyphs: emoji, each a quad off a page of the
 * dynamic atlas that holds its own colors. They are sampled as an image is and
 * take nothing from the text's fill but its opacity, the way a browser paints
 * them. One drawn larger than its bake samples a sharper one where it has
 * landed (`sharperColorGlyph`), over the same box.
 */
export function drawColorGlyphs(ctx: DrawContext, group: LaidOutGroup, dx: number, dy: number): void {
  const fill = group.fill?.paint;
  if (fill === undefined || group.quads.length === 0) return;
  if (!syncColorPageTexture(ctx.textureCache, group.page)) return;
  const opacity = isSolidPaint(fill) ? solidColor(fill)[3] : (fill.opacity ?? 1);
  const baseId = colorPageTextureId(group.page);

  const batch = ctx.drawBatch;
  const m = ctx.state.transform;
  // Device px per world unit along whichever way is stretched most: a bake short of that is soft there, and one past
  // the other way's is minified through its mipmaps.
  const { x: sx, y: sy } = deviceScaleOf(ctx);
  const toDevice = stretchOf(m, sx, sy);
  const anisotropy = ctx.gpu.limits.maxAnisotropy ?? 1;
  let atlasId = baseId;
  let { slot, tint } = stageColorGlyphs(ctx, atlasId);
  const restage = (): void => {
    ({ slot, tint } = stageColorGlyphs(ctx, atlasId));
  };

  const push = (q: LaidOutQuad): void => {
    if (batch.wouldOverflow(4)) {
      flushBatch(ctx);
      restage();
    }
    let cut: BatchCut | null | undefined;
    // A turned glyph's quad is still its upright box, drawn through the turn.
    const qm = q.rotate
      ? mat3.multiply(m, mat3.fromAffine(rotateAboutPoint(q.penX + dx, q.baselineY + dy, q.rotate * DEG_TO_RAD)))
      : m;
    while (!batch.pushQuad(
      q.x0 + dx, q.y0 + dy, q.x1 - q.x0, q.y1 - q.y0, qm,
      q.u0, q.v0, q.u1, q.v1, opacity * tint[3], slot, tint[0], tint[1], tint[2],
    )) {
      cut = enterUncut(ctx);
      restage();
    }
    if (cut !== undefined) {
      leaveUncut(ctx, cut);
      restage();
    }
  };

  const visiblePadding = ctx.state.colorMatrix[19] > 0;
  for (const base of group.quads) {
    const sharp = sharper(ctx, base, toDevice, anisotropy);
    const id = sharp?.atlasId ?? baseId;
    if (id !== atlasId) {
      atlasId = id;
      restage();
    }
    if (sharp && visiblePadding) {
      for (const quad of preservePadding(base, sharp.quad)) push(quad);
    } else push(sharp?.quad ?? base);
  }
}

/** Sample the sharp ink within the old box and use a transparent texel for the rest of that box. */
function preservePadding(base: LaidOutQuad, sharp: LaidOutQuad): LaidOutQuad[] {
  const { x0: left, y0: top, x1: right, y1: bottom } = base;
  const x0 = Math.max(left, sharp.x0), y0 = Math.max(top, sharp.y0);
  const x1 = Math.min(right, sharp.x1), y1 = Math.min(bottom, sharp.y1);
  const u = sharp.u0 + 0.5 / PAGE_SIZE, v = sharp.v0 + 0.5 / PAGE_SIZE;
  const pad = (x0: number, y0: number, x1: number, y1: number): LaidOutQuad =>
    ({ ...sharp, x0, y0, x1, y1, u0: u, v0: v, u1: u, v1: v });
  if (x0 >= x1 || y0 >= y1) return [pad(left, top, right, bottom)];
  const quads: LaidOutQuad[] = [];
  if (top < y0) quads.push(pad(left, top, right, y0));
  if (left < x0) quads.push(pad(left, y0, x0, y1));
  if (x1 < right) quads.push(pad(x1, y0, right, y1));
  if (y1 < bottom) quads.push(pad(left, y1, right, bottom));
  const uAt = (x: number) => lerp(sharp.u0, sharp.u1, (x - sharp.x0) / (sharp.x1 - sharp.x0));
  const vAt = (y: number) => lerp(sharp.v0, sharp.v1, (y - sharp.y0) / (sharp.y1 - sharp.y0));
  quads.push({ ...sharp, x0, y0, x1, y1, u0: uAt(x0), u1: uAt(x1), v0: vAt(y0), v1: vAt(y1) });
  return quads;
}

/**
 * `q` resampled from a sharper bake of its glyph, when it is drawn at
 * `toDevice` device px a world unit and one has landed; else null.
 */
function sharper(
  ctx: DrawContext, q: LaidOutQuad, toDevice: ReturnType<typeof stretchOf>, anisotropy: number,
): { quad: LaidOutQuad; atlasId: string } | null {
  const char = q.colorGlyph;
  if (!char || char.page < 0 || char.width === 0) return null;
  /** World units a base texel covers. */
  const texel = (q.x1 - q.x0) / char.width;
  const sharp = sharperColorGlyph(char, texel * toDevice.most, texel * toDevice.least, anisotropy);
  if (!sharp || !syncSharpColorPageTexture(ctx.textureCache, sharp.glyph.page)) return null;
  const g = sharp.glyph;
  const k = 2 ** sharp.level;
  const x0 = q.x0 + (g.xoffset - char.xoffset) * texel;
  const y0 = q.y0 + (g.yoffset - char.yoffset) * texel;
  return {
    quad: {
      x0, y0, x1: x0 + (g.width / k) * texel, y1: y0 + (g.height / k) * texel,
      u0: g.x / PAGE_SIZE, v0: g.y / PAGE_SIZE,
      u1: (g.x + g.width) / PAGE_SIZE, v1: (g.y + g.height) / PAGE_SIZE,
      baselineY: q.baselineY, penX: q.penX, rotate: q.rotate,
    },
    atlasId: sharpColorPageTextureId(g.page),
  };
}
