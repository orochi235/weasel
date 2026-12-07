import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { meshFromStops, seedMeshPatch, type MeshGradientPaint } from '@weasel-js/renderer/mesh';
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
    patches: mesh.patches.map((p) => ({ ...p, points: p.points.map((q) => ({ x: q.x * size, y: q.y * size })) })),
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

  it('draws one handle for a corner two patches share', () => {
    const bands = local(meshFromStops([
      { offset: 0, color: '#000' }, { offset: 0.5, color: '#888' }, { offset: 1, color: '#fff' },
    ]));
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

  it('writes nothing for a press that never moved', () => {
    const { onChange } = mount(local(seedMeshPatch('#3366ccff')));
    const handle = screen.getByLabelText('Patch 1 corner 1');
    fireEvent.pointerDown(handle, { clientX: 10, clientY: 20, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientX: 10, clientY: 20, pointerId: 1 });
    expect(onChange).not.toHaveBeenCalled();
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
    const two = { ...one, patches: [...one.patches, ...one.patches.map((p) => ({ ...p, points: p.points.map((q) => ({ x: q.x + 100, y: q.y })) }))] };
    function Live() {
      const [value, setValue] = useState<MeshGradientPaint>(two);
      const take = (next: Paint) => setValue(next as unknown as MeshGradientPaint);
      return <MeshHandles value={value} toScreen={toScreen} toLocal={toLocal} onInput={take} onChange={take} width={400} height={300} />;
    }
    render(<Live />);
    const moving = screen.getAllByRole('button').find((b) => /^Patch 2 edge \d control/.test(b.getAttribute('aria-label') ?? ''))!;
    const target = screen.getByLabelText('Patch 1 edge 1 control 1');
    const label = moving.getAttribute('aria-label')!;
    fireEvent.pointerDown(moving, { clientX: Number(moving.getAttribute('cx')), clientY: Number(moving.getAttribute('cy')), pointerId: 1 });
    fireEvent.pointerMove(moving, { clientX: Number(target.getAttribute('cx')), clientY: Number(target.getAttribute('cy')), pointerId: 1 });
    expect(moving.isConnected).toBe(true);
    expect(screen.getByLabelText(label)).toBe(moving);
    expect(moving.getAttribute('cx')).toBe(target.getAttribute('cx'));
  });

  it('keeps a point dragged onto another patch\'s point its own handle while another pointer lets go', () => {
    const one = local(seedMeshPatch('#3366ccff'));
    const two = { ...one, patches: [...one.patches, ...one.patches.map((p) => ({ ...p, points: p.points.map((q) => ({ x: q.x + 100, y: q.y })) }))] };
    function Live() {
      const [value, setValue] = useState<MeshGradientPaint>(two);
      const take = (next: Paint) => setValue(next as unknown as MeshGradientPaint);
      return <MeshHandles value={value} toScreen={toScreen} toLocal={toLocal} onInput={take} onChange={take} width={400} height={300} />;
    }
    render(<Live />);
    const moving = screen.getAllByRole('button').find((b) => /^Patch 2 edge \d control/.test(b.getAttribute('aria-label') ?? ''))!;
    const target = screen.getByLabelText('Patch 1 edge 1 control 1');
    const other = screen.getByLabelText('Patch 1 corner 1');
    const label = moving.getAttribute('aria-label')!;
    const otherAt = { clientX: Number(other.getAttribute('cx')), clientY: Number(other.getAttribute('cy')) };
    fireEvent.pointerDown(other, { ...otherAt, pointerId: 2 });
    fireEvent.pointerDown(moving, { clientX: Number(moving.getAttribute('cx')), clientY: Number(moving.getAttribute('cy')), pointerId: 1 });
    fireEvent.pointerMove(moving, { clientX: Number(target.getAttribute('cx')), clientY: Number(target.getAttribute('cy')), pointerId: 1 });
    fireEvent.pointerUp(other, { ...otherAt, pointerId: 2 });
    expect(moving.isConnected).toBe(true);
    expect(screen.getByLabelText(label)).toBe(moving);
  });

  it('ends a drag whose patch the value loses mid-drag, without throwing or putting the patch back', () => {
    const one = local(seedMeshPatch('#3366ccff'));
    const two = { ...one, patches: [...one.patches, ...one.patches.map((p) => ({ ...p, points: p.points.map((q) => ({ x: q.x + 100, y: q.y })) }))] };
    const onInput = vi.fn();
    const onChange = vi.fn();
    const onCancel = vi.fn();
    const props = { toScreen, toLocal, onInput, onChange, onCancel, width: 400, height: 300 };
    const view = render(<MeshHandles value={two} {...props} />);
    const corner = screen.getByLabelText('Patch 2 corner 3');
    const at = { clientX: Number(corner.getAttribute('cx')), clientY: Number(corner.getAttribute('cy')) };
    fireEvent.pointerDown(corner, { ...at, pointerId: 1 });
    fireEvent.pointerMove(corner, { clientX: at.clientX + 20, clientY: at.clientY, pointerId: 1 });
    view.rerender(<MeshHandles value={one} {...props} />);
    const sent = onInput.mock.calls.length;
    expect(() => {
      fireEvent.pointerMove(corner, { clientX: at.clientX + 40, clientY: at.clientY, pointerId: 1 });
      fireEvent.pointerUp(corner, { clientX: at.clientX + 40, clientY: at.clientY, pointerId: 1 });
    }).not.toThrow();
    expect(onInput).toHaveBeenCalledTimes(sent);
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText('Patch 2 corner 3')).toBeNull();
  });
});
