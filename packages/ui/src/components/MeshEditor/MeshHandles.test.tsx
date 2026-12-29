import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { meshFromStops, patchPoints, seedMeshPatch, type MeshGradientPaint } from '@weasel-js/renderer/mesh';
import { handleHalf } from '../../handles';
import { useState } from 'react';
import type { Paint } from '@weasel-js/paint';
import { MeshHandles } from './MeshHandles';
import '@weasel-js/paint-kinds/mesh';

/** A 2× zoom panned by (10, 20), so mesh space and overlay pixels differ. */
const toScreen = (p: { x: number; y: number }) => ({ x: p.x * 2 + 10, y: p.y * 2 + 20 });
const toLocal = (p: { x: number; y: number }) => ({ x: (p.x - 10) / 2, y: (p.y - 20) / 2 });

beforeAll(() => {
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 400, bottom: 300, width: 400, height: 300, toJSON: () => {} } as DOMRect;
  };
});

/** The seed patch scaled onto a 100-unit square, in a local frame. */
function local(mesh: MeshGradientPaint, size = 100): MeshGradientPaint {
  return {
    ...mesh,
    units: 'local',
    patches: mesh.patches.map((p) => ({ ...p, points: patchPoints(p.points.map((q) => ({ x: q.x * size, y: q.y * size }))) })),
  };
}

function drag(label: string, to: { x: number; y: number }): void {
  const handle = screen.getByLabelText(label);
  const at = { clientX: Number(handle.getAttribute('cx')), clientY: Number(handle.getAttribute('cy')) };
  fireEvent.pointerDown(handle, { ...at, pointerId: 1 });
  fireEvent.pointerMove(handle, { clientX: to.x, clientY: to.y, pointerId: 1 });
  fireEvent.pointerUp(handle, { clientX: to.x, clientY: to.y, pointerId: 1 });
}

function mount(value: MeshGradientPaint, onChange = vi.fn(), onInput = vi.fn()) {
  render(
    <MeshHandles value={value} toScreen={toScreen} toLocal={toLocal}
      onInput={onInput} onChange={onChange} width={400} height={300} />,
  );
  return { onChange, onInput };
}

/** A caller that writes each preview and commit back. */
function Live({ initial }: { initial: MeshGradientPaint }) {
  const [value, setValue] = useState<MeshGradientPaint>(initial);
  const take = (next: Paint) => setValue(next as unknown as MeshGradientPaint);
  return <MeshHandles value={value} toScreen={toScreen} toLocal={toLocal} onInput={take} onChange={take} width={400} height={300} />;
}

describe('MeshHandles', () => {
  it('puts a handle on every corner and edge control, through toScreen', () => {
    mount(local(seedMeshPatch('#3366ccff')));
    expect(screen.getAllByRole('button')).toHaveLength(12);
    expect(screen.getByLabelText('Patch 1 corner 3')).toHaveAttribute('cx', '210');
    expect(screen.getByLabelText('Patch 1 corner 3')).toHaveAttribute('cy', '220');
  });

  it('sizes corners and controls from the handle-size tokens', () => {
    mount(local(seedMeshPatch('#3366ccff')));
    expect(Number(screen.getByLabelText('Patch 1 corner 1').getAttribute('r')))
      .toBe(handleHalf('--wzl-handle-size-lg'));
    expect(Number(screen.getByLabelText('Patch 1 edge 1 control 1').getAttribute('r')))
      .toBe(handleHalf('--wzl-handle-size'));
  });

  it('moves the corner when a nearer control does not cover the press', () => {
    const value = local(seedMeshPatch('#3366ccff'));
    const patch = value.patches[0];
    const points = patchPoints(patch.points.map((point, index) => index === 1 ? { x: 5.625, y: 0 } : point));
    const { onChange } = mount({ ...value, patches: [{ ...patch, points }] });
    const corner = screen.getByLabelText('Patch 1 corner 1');
    const press = { clientX: 15.8, clientY: 20, pointerId: 1 };
    fireEvent.pointerDown(corner, press);
    fireEvent.pointerMove(corner, { ...press, clientY: 40 });
    fireEvent.pointerUp(corner, { ...press, clientY: 40 });
    const next = onChange.mock.calls[0][0] as unknown as MeshGradientPaint;
    expect(next.patches[0].points[0]).toEqual({ x: 0, y: 10 });
    expect(next.patches[0].points[1]).toEqual({ x: 5.625, y: 10 });
  });

  it('draws one handle for a corner two patches share', () => {
    const bands = local(meshFromStops({ stops: ['#000', '#888', '#fff'] }));
    mount(bands);
    // Two bands: six corners and fourteen controls, not eight and sixteen.
    expect(screen.getAllByRole('button')).toHaveLength(20);
  });

  it('previews through onInput and commits once, as a mesh paint in mesh space', () => {
    const { onChange, onInput } = mount(local(seedMeshPatch('#3366ccff')));
    drag('Patch 1 corner 3', { x: 250, y: 260 });

    expect(onInput).toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledTimes(1);
    const next = onChange.mock.calls[0][0] as unknown as MeshGradientPaint;
    expect(next.kind).toBe('mesh-gradient');
    expect(next.patches[0].points[6]).toEqual({ x: 120, y: 120 });
  });

  it('nudges a handle with the arrow keys', () => {
    const { onChange } = mount(local(seedMeshPatch('#3366ccff')));
    fireEvent.keyDown(screen.getByLabelText('Patch 1 corner 1'), { key: 'ArrowRight', shiftKey: true });
    const next = onChange.mock.calls[0][0] as unknown as MeshGradientPaint;
    // Ten overlay pixels at 2× is five mesh units.
    expect(next.patches[0].points[0]).toEqual({ x: 5, y: 0 });
  });

  it('keeps a point dragged onto another patch\'s point its own handle until the drag lands', () => {
    const one = local(seedMeshPatch('#3366ccff'));
    const two = { ...one, patches: [...one.patches, ...one.patches.map((p) => ({ ...p, points: patchPoints(p.points.map((q) => ({ x: q.x + 100, y: q.y }))) }))] };
    render(<Live initial={two} />);
    const moving = screen.getAllByRole('button').find((b) => /^Patch 2 edge \d control/.test(b.getAttribute('aria-label') ?? ''))!;
    const target = screen.getByLabelText('Patch 1 edge 1 control 1');
    const label = moving.getAttribute('aria-label')!;
    fireEvent.pointerDown(moving, { clientX: Number(moving.getAttribute('cx')), clientY: Number(moving.getAttribute('cy')), pointerId: 1 });
    fireEvent.pointerMove(moving, { clientX: Number(target.getAttribute('cx')), clientY: Number(target.getAttribute('cy')), pointerId: 1 });
    expect(moving.isConnected).toBe(true);
    expect(screen.getByLabelText(label)).toBe(moving);
    expect(moving.getAttribute('cx')).toBe(target.getAttribute('cx'));
  });

});
