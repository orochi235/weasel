import { beforeAll } from 'vitest';
import { screen } from '@testing-library/react';
import { patchPoints, seedMeshPatch, type MeshGradientPaint } from '@weasel-js/renderer/mesh';
import { describeEditProtocol } from '../../testing/describeEditProtocol.fixtures';
import { MeshHandles } from './MeshHandles';

const toScreen = (p: { x: number; y: number }) => ({ x: p.x * 2 + 10, y: p.y * 2 + 20 });
const toLocal = (p: { x: number; y: number }) => ({ x: (p.x - 10) / 2, y: (p.y - 20) / 2 });

beforeAll(() => {
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 400, bottom: 300, width: 400, height: 300, toJSON: () => {} } as DOMRect;
  };
});

const seed = seedMeshPatch('#3366ccff');
const square = (dx: number) => seed.patches.map((p) => ({ ...p, points: patchPoints(p.points.map((q) => ({ x: q.x * 100 + dx, y: q.y * 100 }))) }));
const TWO: MeshGradientPaint = { ...seed, units: 'local', patches: [...square(0), ...square(100)] };

const RED = '#ff0000ff';
const corner = () => screen.getByLabelText('Patch 2 corner 3');

// A corner carries its edge controls, whose thirds round: released at its start, the drag has to find them exactly.
describeEditProtocol<MeshGradientPaint>('MeshHandles', {
  value: TWO,
  render: (value, { onInput, onChange, onCancel }, hold) => (
    <MeshHandles
      value={value} onCancel={onCancel}
      onInput={onInput && ((next) => onInput(next as unknown as MeshGradientPaint))}
      onChange={(next) => onChange?.(next as unknown as MeshGradientPaint)}
      toScreen={toScreen} toLocal={toLocal} width={400} height={300} {...hold}
    />
  ),
  drawn: () => screen.getAllByRole('button').map((b) => [b.getAttribute('cx'), b.getAttribute('cy')]),
  drag: {
    target: corner,
    from: { clientX: 410, clientY: 220 }, to: { clientX: 443, clientY: 251 }, past: { clientX: 457, clientY: 260 },
    second: () => screen.getByLabelText('Patch 1 corner 1'),
  },
  key: { target: corner, key: 'ArrowRight' },
  without: (value) => ({ ...value, patches: value.patches.slice(0, 1) }),
  elsewhere: (value) => ({
    ...value, patches: value.patches.map((p) => ({ ...p, colors: [RED, RED, RED, RED] as const })),
  }),
});
