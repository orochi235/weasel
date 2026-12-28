/**
 * A group color matrix that gives everything it draws one color, which SVG can hold as the children's own paint and an
 * opacity: a blurred drop shadow is drawn as coverage under one (`dropShadowCommand`).
 */
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/core';
import { isSolidPaint, parseColor, rgbaToHex, solid } from '@weasel-js/paint';
import { IDENTITY_COLOR_MATRIX } from '@weasel-js/renderer';

const inUnit = (v: number): boolean => v >= 0 && v <= 1;

/** The matrix `cmd` puts its colors through, `undefined` for none or one that leaves every color as it is. */
export function colorMatrixOf(cmd: GroupDrawCommand): GroupDrawCommand['colorMatrix'] {
  const m = cmd.colorMatrix;
  return m && IDENTITY_COLOR_MATRIX.every((v, i) => v === m[i]) ? undefined : m;
}

/** The color `m` gives whatever goes through it and the factor it scales alpha by, or `null` where it does more. */
export function constantColorOf(m: GroupDrawCommand['colorMatrix']): { color: string; alpha: number } | null {
  if (!m) return null;
  const readsColor = [0, 1, 2, 3, 5, 6, 7, 8, 10, 11, 12, 13, 15, 16, 17].some((i) => m[i] !== 0);
  const [r, g, b, alpha] = [m[4]!, m[9]!, m[14]!, m[18]!];
  if (readsColor || m[19] !== 0 || ![r, g, b, alpha].every(inUnit)) return null;
  return { color: rgbaToHex([r, g, b, 1]), alpha };
}

/** `cmds` with every fill in `color`, at the alpha it had; `null` where something in them has no solid fill to color. */
export function inConstantColor(cmds: readonly DrawCommand[], color: string): DrawCommand[] | null {
  const out: DrawCommand[] = [];
  for (const cmd of cmds) {
    if (cmd.kind === 'group') {
      const children = colorMatrixOf(cmd) ? null : inConstantColor(cmd.children, color);
      if (!children) return null;
      out.push({ ...cmd, children });
      continue;
    }
    const paint = cmd.kind === 'path' && !cmd.stroke && !cmd.vertexColors ? cmd.fill?.paint : undefined;
    if (cmd.kind !== 'path' || !paint || !isSolidPaint(paint)) return null;
    const alpha = (paint.opacity ?? 1) * parseColor(paint.color)[3];
    out.push({ ...cmd, fill: { ...cmd.fill, paint: { ...solid(color), ...(alpha === 1 ? {} : { opacity: alpha }) } } });
  }
  return out;
}
