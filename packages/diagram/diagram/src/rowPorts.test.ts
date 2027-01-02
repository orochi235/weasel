import { rotatePoint } from '@weasel-js/core/math';
import { describe, expect, it } from 'vitest';
import { bodyTrait, layoutBody, layoutRowPorts, type BodySpec, type MeasureRowText } from './body';
import { bodyLayoutOf } from './bodyRelayout';
import { outlineRings } from './onOutline';
import type { Outline } from './outline';
import { portsOf } from './ports';
import type { DiagramNode, Port } from './types';

const measure: MeasureRowText = (text) => ({ width: text.length * 10, height: 20 });
const ROW = {
  kind: 'ports',
  left: [{ id: 'a', label: 'a' }, { id: 'b', label: 'b' }, { id: 'c', label: 'c' }],
  right: [{ id: 'x', label: 'x' }, { id: 'y', label: 'y' }],
} as const;
const specOf = (outline: Outline): BodySpec => ({ outline, rows: [{ kind: 'label', text: 'Mix' }, ROW], verticalAlign: 'top' });
const BOX = { x: 20, y: 40, width: 300, height: 260 };

const portsIn = (trait: DiagramNode, pose: typeof BOX & { rotation?: number }): Map<string, Port> =>
  new Map(portsOf({ id: 'n', kind: 'mark', data: { diagram: trait } }, pose).map((p) => [p.id, p]));

describe('a row\'s ports', () => {
  it.each([
    ['as built', BOX],
    ['resized', { x: 0, y: 0, width: 420, height: 500 }],
    ['turned', { ...BOX, rotation: 0.7 }],
  ])('meet a diamond level with their labels, on their own side, %s', (_how, pose) => {
    const spec = specOf('diamond');
    const built = bodyTrait(spec, BOX, measure);
    const ports = portsIn({ ...built, ...bodyLayoutOf(spec, built, measure) }, pose);
    const { x, y, width, height } = pose;
    const row = layoutBody(spec, { x, y, width, height }, measure)[1]!;
    const [cx, cy] = [x + width / 2, y + height / 2];
    for (const label of layoutRowPorts(ROW, row, measure)) {
      const { point } = ports.get(label.port.id)!;
      const flat = rotatePoint(point.x, point.y, cx, cy, -((pose as { rotation?: number }).rotation ?? 0));
      const level = label.y + label.height / 2;
      const reach = (width / 2) * (1 - Math.abs(level - cy) / (height / 2));
      expect(flat.y).toBeCloseTo(level);
      expect(flat.x).toBeCloseTo(label.side === 'left' ? cx - reach : cx + reach);
    }
  });

  it('stay at the edge of the bounds beside a figure\'s label strip', () => {
    const spec: BodySpec = { ...specOf('user'), rows: [ROW], verticalAlign: 'bottom' };
    const ports = portsIn(bodyTrait(spec, BOX, measure), BOX);
    const bottom = Math.max(...outlineRings('user', BOX).flat().filter((_, i) => i % 2 === 1));
    const { point } = ports.get('c')!;
    expect(point.y).toBeGreaterThan(bottom);
    expect(point.x).toBe(BOX.x);
  });
});
