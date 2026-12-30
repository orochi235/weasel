import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { screen, fireEvent } from '@testing-library/react';
import type { Paint } from '@weasel-js/paint';
import { seedMeshPatch, type MeshGradientPaint } from '@weasel-js/renderer/mesh';
import { MeshEditor } from './MeshEditor';
import s from './MeshEditor.module.css';
import { PaintInput } from '../PaintInput';
import { renderWithIcons } from '../../testing/withIcons';
import '@weasel-js/paint-kinds/mesh';

const MESH = seedMeshPatch('#ff0000ff') as MeshGradientPaint;

/** A caller that writes each preview back, noting each one in `seen`. */
function Echo({ start, seen }: { start: MeshGradientPaint; seen: MeshGradientPaint[] }) {
  const [paint, setPaint] = useState(start);
  const take = (next: Paint) => {
    seen.push(next as unknown as MeshGradientPaint);
    setPaint(next as unknown as MeshGradientPaint);
  };
  return <MeshEditor value={paint} onInput={take} onChange={() => {}} />;
}

describe('MeshEditor', () => {
  it('renders one swatch per corner, numbered in the patch walk order', () => {
    renderWithIcons(<MeshEditor value={MESH} onChange={() => {}} />);
    for (let i = 1; i <= 4; i++) {
      expect(screen.getByLabelText(`Patch 1 corner ${i}`)).toBeInTheDocument();
    }
  });

  it('recolors one corner and leaves the geometry alone', () => {
    const onChange = vi.fn();
    renderWithIcons(<MeshEditor value={MESH} onChange={onChange} />);
    const swatch = screen.getByLabelText('Patch 1 corner 2');
    fireEvent.input(swatch, { target: { value: '#00ff00' } });
    fireEvent.blur(swatch);

    expect(onChange).toHaveBeenCalledTimes(1);
    const next = onChange.mock.calls[0][0] as MeshGradientPaint;
    expect(next.patches[0].colors[1]).toBe('#00ff00ff');
    expect(next.patches[0].colors[0]).toBe(MESH.patches[0].colors[0]);
    expect(next.patches[0].points).toEqual(MESH.patches[0].points);
  });

  it('draws a commit-only caller\'s opacity drag in the patch swatch until the release', () => {
    const onChange = vi.fn();
    const { container } = renderWithIcons(<MeshEditor value={MESH} onChange={onChange} />);
    const swatch = () => container.querySelector<HTMLElement>(`.${s.preview}`)!.style.background;
    const before = swatch();
    const slider = screen.getByLabelText('Patch 1 corner 1 opacity');
    fireEvent.pointerDown(slider);
    fireEvent.input(slider, { target: { value: '20' } });
    expect(swatch()).not.toBe(before);
    fireEvent.pointerUp(slider);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('gives back the corner\'s color as it was stored when an opacity drag is canceled', () => {
    const start: MeshGradientPaint = { ...MESH, patches: [{ ...MESH.patches[0]!, colors: ['#f00', '#f00', '#f00', '#f00'] }] };
    const seen: MeshGradientPaint[] = [];
    renderWithIcons(<Echo start={start} seen={seen} />);
    const slider = screen.getByLabelText('Patch 1 corner 1 opacity');
    fireEvent.pointerDown(slider);
    fireEvent.input(slider, { target: { value: '40' } });
    fireEvent.keyDown(slider, { key: 'Escape' });
    expect(seen.at(-1)!.patches[0]!.colors[0]).toBe('#f00');
  });

  it('ends a corner drag on the previous owner when the owner changes mid-drag', () => {
    const previous = vi.fn();
    const canceled = vi.fn();
    const current = vi.fn();
    const other: MeshGradientPaint = seedMeshPatch('#0000ffff') as MeshGradientPaint;
    const { rerender } = renderWithIcons(<MeshEditor value={MESH} owner="a" onInput={previous} onChange={previous} onCancel={canceled} />);
    const slider = screen.getByLabelText('Patch 1 corner 1 opacity');
    fireEvent.pointerDown(slider);
    fireEvent.input(slider, { target: { value: '20' } });
    expect(previous).toHaveBeenCalledOnce();
    rerender(<MeshEditor value={other} owner="b" onInput={current} onChange={current} />);
    expect(canceled).toHaveBeenCalledOnce();
    // The new owner's field is another element; the pointer still holds the old one.
    expect(screen.getByLabelText('Patch 1 corner 1 opacity')).not.toBe(slider);
    fireEvent.input(slider, { target: { value: '30' } });
    fireEvent.pointerUp(document);
    expect(current).not.toHaveBeenCalled();
  });

  it('commits the blend space', () => {
    const onChange = vi.fn();
    renderWithIcons(<MeshEditor value={MESH} onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: 'OKLab' }));
    expect(onChange.mock.calls[0][0]).toMatchObject({ interpolate: 'oklab' });
  });

  it('numbers the patches when there is more than one', () => {
    const two: MeshGradientPaint = { ...MESH, patches: [MESH.patches[0], MESH.patches[0]] };
    renderWithIcons(<MeshEditor value={two} onChange={() => {}} />);
    expect(screen.getByLabelText('Patch 2 corner 1')).toBeInTheDocument();
  });
});

describe('PaintInput holding a mesh', () => {
  it('edits it as a mesh rather than flattening it to a solid', () => {
    const onChange = vi.fn();
    renderWithIcons(<PaintInput value={MESH as unknown as Paint} onChange={onChange} aria-label="Fill" />);
    const swatch = screen.getByLabelText('Patch 1 corner 1');
    fireEvent.input(swatch, { target: { value: '#0000ff' } });
    fireEvent.blur(swatch);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toMatchObject({ kind: 'mesh-gradient' });
  });

  it('lights the mesh segment in the kind bar', () => {
    renderWithIcons(<PaintInput value={MESH as unknown as Paint} onChange={() => {}} aria-label="Fill" />);
    expect(screen.getByRole('radio', { name: 'Mesh' })).toBeChecked();
  });
});
