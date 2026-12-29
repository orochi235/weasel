import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { act, screen, fireEvent, within } from '@testing-library/react';
import type { Paint, GradStop, GradientPaint } from '@weasel-js/paint';
import { seedMeshPatch, type MeshGradientPaint } from '@weasel-js/renderer/mesh';
import { asPaint, getPaintKind, registerPaintKind } from '@weasel-js/paint-kinds';
import { GradientEditor } from './GradientEditor';
import { renderWithIcons } from '../../testing/withIcons';
import { stubRect } from '../Slider/testing/stubRect';
import { OpacityRange } from '../OpacityRange/OpacityRange';
import '@weasel-js/paint-kinds/mesh';

const LINEAR: GradientPaint = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0 },
  to: { x: 100, y: 0 },
  stops: [
    { offset: 0, color: '#ff0000ff' },
    { offset: 1, color: '#0000ffff' },
  ],
  units: 'local',
};

describe('GradientEditor', () => {
  it('recoloring a stop commits the whole gradient, geometry intact', () => {
    const onChange = vi.fn();
    renderWithIcons(<GradientEditor value={LINEAR} onChange={onChange} />);
    const swatch = screen.getByLabelText('Stop 1');
    fireEvent.input(swatch, { target: { value: '#00ff00' } });
    fireEvent.blur(swatch);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toMatchObject({
      kind: 'linear-gradient',
      from: { x: 0, y: 0 },
      to: { x: 100, y: 0 },
      units: 'local',
      stops: [
        { offset: 0, color: '#00ff00ff' },
        { offset: 1, color: '#0000ffff' },
      ],
    });
  });

  it('previews a recolor through onInput without committing it', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    renderWithIcons(<GradientEditor value={LINEAR} onInput={onInput} onChange={onChange} />);
    fireEvent.input(screen.getByLabelText('Stop 1'), { target: { value: '#00ff00' } });

    expect(onInput).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('switching kind preserves stops, units and opacity', () => {
    const onChange = vi.fn();
    renderWithIcons(<GradientEditor value={{ ...LINEAR, opacity: 0.4 }} onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Radial' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toMatchObject({
      kind: 'radial-gradient',
      center: { x: 50, y: 0 },
      radius: 50,
      units: 'local',
      opacity: 0.4,
      stops: LINEAR.stops,
    });
  });

  it.each([
    ['Radial', 'radial-gradient', false],
    ['Radial', 'radial-gradient', true],
    ['Mesh', 'mesh-gradient', false],
    ['Mesh', 'mesh-gradient', true],
  ] as const)('finishes a native pick before switching to %s', (label, kind, preview) => {
    const changed = vi.fn();
    const canceled = vi.fn();
    function Editor() {
      const [value, setValue] = useState<Paint>(LINEAR);
      return <GradientEditor value={value} onInput={preview ? setValue : undefined} onCancel={canceled} onChange={(next) => {
        changed(next);
        setValue(next);
      }} />;
    }
    renderWithIcons(<Editor />);
    fireEvent.input(screen.getByLabelText('Stop 1'), { target: { value: '#00ff00' } });
    fireEvent.click(screen.getByRole('radio', { name: label }));
    expect(changed.mock.calls.map(([paint]) => paint.kind)).toEqual(['linear-gradient', kind]);
    expect(changed.mock.calls[0][0].stops[0].color).toBe('#00ff00ff');
    expect(screen.getByRole('radio', { name: label })).toBeChecked();
    expect(canceled).not.toHaveBeenCalled();
  });

  it('hides the kind switch when the surrounding UI owns it', () => {
    renderWithIcons(<GradientEditor value={LINEAR} onChange={() => {}} kindSwitch={false} />);
    expect(screen.queryByRole('radio', { name: 'Radial' })).not.toBeInTheDocument();
  });

  it('numbers stops along the gradient and recolors the stop each number stands for', () => {
    const onChange = vi.fn();
    const unordered: GradientPaint = {
      ...LINEAR,
      stops: [
        { offset: 1, color: '#0000ffff' },
        { offset: 0, color: '#ff0000ff' },
      ],
    };
    renderWithIcons(<GradientEditor value={unordered} onChange={onChange} />);
    // The leftmost stop is stops[1]: numbered by where it sits, written by index.
    const swatch = screen.getByLabelText('Stop 1');
    fireEvent.input(swatch, { target: { value: '#00ff00' } });
    fireEvent.blur(swatch);

    expect(onChange.mock.calls[0][0].stops).toEqual([
      { offset: 1, color: '#0000ffff' },
      { offset: 0, color: '#00ff00ff' },
    ]);
  });

  describe('the interpolation space', () => {
    it('commits the space the reader picked, geometry and stops intact', () => {
      const onChange = vi.fn();
      renderWithIcons(<GradientEditor value={LINEAR} onChange={onChange} />);
      fireEvent.click(screen.getByRole('radio', { name: 'OKLCh' }));

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange.mock.calls[0][0]).toMatchObject({
        kind: 'linear-gradient',
        from: { x: 0, y: 0 },
        to: { x: 100, y: 0 },
        units: 'local',
        interpolate: 'oklch',
        stops: LINEAR.stops,
      });
    });

    it('shows sRGB as the state of a gradient that named no space', () => {
      renderWithIcons(<GradientEditor value={LINEAR} onChange={() => {}} />);
      expect(screen.getByRole('radio', { name: 'sRGB' })).toBeChecked();
    });

    it('hides the switch when the surrounding UI owns it', () => {
      renderWithIcons(<GradientEditor value={LINEAR} onChange={() => {}} spaceSwitch={false} />);
      expect(screen.queryByRole('radio', { name: 'OKLCh' })).not.toBeInTheDocument();
    });

  });

  describe('kinds', () => {
    const kindNames = () =>
      within(screen.getByRole('radiogroup', { name: 'Gradient kind' }))
        .getAllByRole('radio')
        .map((r) => r.getAttribute('aria-label') ?? r.textContent);

    it('offers every registered gradient kind, mesh included', () => {
      renderWithIcons(<GradientEditor value={LINEAR} onChange={() => {}} />);
      expect(kindNames()).toEqual(['Linear', 'Radial', 'Conic', 'Mesh']);
    });

    it('offers a kind a consumer registers with a stop reading', () => {
      const dispose = registerPaintKind({
        id: 'diamond-gradient',
        label: 'Diamond',
        seed: (color) => asPaint({ kind: 'diamond-gradient', stops: [{ offset: 0, color }] }),
        colorOf: () => undefined,
        stopsOf: (paint) => (paint as unknown as { stops: GradStop[] }).stops,
        fromStops: ({ stops }) => asPaint({ kind: 'diamond-gradient', stops }),
      });
      try {
        renderWithIcons(<GradientEditor value={LINEAR} onChange={() => {}} />);
        expect(kindNames()).toContain('Diamond');
      } finally {
        act(() => { dispose(); });
      }
    });

    it('picks up a gradient kind registered after it mounted', () => {
      renderWithIcons(<GradientEditor value={LINEAR} onChange={() => {}} />);
      expect(kindNames()).not.toContain('Diamond');
      let dispose = (): void => {};
      act(() => {
        dispose = registerPaintKind({
          id: 'diamond-gradient',
          label: 'Diamond',
          seed: (color) => asPaint({ kind: 'diamond-gradient', stops: [{ offset: 0, color }] }),
          colorOf: () => undefined,
          stopsOf: (paint) => (paint as unknown as { stops: GradStop[] }).stops,
          fromStops: ({ stops }) => asPaint({ kind: 'diamond-gradient', stops }),
        });
      });
      try {
        expect(kindNames()).toContain('Diamond');
      } finally {
        act(() => { dispose(); });
      }
    });

    it('switches a stop gradient to a mesh carrying its colors', () => {
      const onChange = vi.fn();
      renderWithIcons(<GradientEditor value={LINEAR} onChange={onChange} />);
      fireEvent.click(screen.getByRole('radio', { name: 'Mesh' }));
      const next = onChange.mock.calls[0][0] as MeshGradientPaint;
      expect(next.kind).toBe('mesh-gradient');
      expect(next.patches[0].colors).toEqual(['#ff0000ff', '#0000ffff', '#0000ffff', '#ff0000ff']);
    });

    it('edits a mesh by its corners, and switches it back to a stop gradient', () => {
      const onChange = vi.fn();
      const mesh = seedMeshPatch('#ff0000ff') as unknown as Paint;
      renderWithIcons(<GradientEditor value={mesh} onChange={onChange} />);
      expect(screen.getByLabelText('Patch 1 corner 1')).toBeInTheDocument();
      expect(screen.queryByRole('slider', { name: /Gradient stop/ })).toBeNull();
      expect(screen.getByRole('radio', { name: 'Mesh' })).toBeChecked();
      expect(screen.getAllByRole('radiogroup', { name: 'Blend space' })).toHaveLength(1);

      fireEvent.click(screen.getByRole('radio', { name: 'Linear' }));
      expect(onChange.mock.calls[0][0]).toMatchObject({ kind: 'linear-gradient', stops: [{ offset: 0, color: '#ff0000ff' }, { offset: 1 }] });
    });

    it.each([
      [LINEAR, 'Stop 1', 'Mesh'],
      [seedMeshPatch('#ff0000ff') as unknown as Paint, 'Patch 1 corner 1', 'Linear'],
    ] as const)('stops a switch after the color pick clears a $kind paint', (value, label, kind) => {
      for (const name of ['OKLab', kind]) {
        const onChange = vi.fn(() => null);
        const { unmount } = renderWithIcons(<GradientEditor value={value} onChange={onChange} />);
        fireEvent.input(screen.getByLabelText(label), { target: { value: '#123456' } });
        fireEvent.click(screen.getByRole('radio', { name }));
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange.mock.calls[0]).toEqual([expect.objectContaining({ kind: value.kind })]);
        unmount();
      }
    });

    it("mounts a registered mesh Editor in place of the kit's, under the same space switch", () => {
      const dispose = registerPaintKind({
        ...getPaintKind('mesh-gradient')!,
        Editor: () => <div data-testid="custom-mesh" />,
      });
      try {
        renderWithIcons(<GradientEditor value={seedMeshPatch('#ff0000ff') as unknown as Paint} onChange={() => {}} />);
        expect(screen.getByTestId('custom-mesh')).toBeInTheDocument();
        expect(screen.queryByLabelText('Patch 1 corner 1')).toBeNull();
        expect(screen.getAllByRole('radiogroup', { name: 'Blend space' })).toHaveLength(1);
      } finally {
        act(() => { dispose(); });
      }
    });
  });

  describe('svg', () => {
    const radios = (group: string) =>
      within(screen.getByRole('radiogroup', { name: group })).getAllByRole('radio').map((r) => r.textContent);

    it('is off by default', () => {
      renderWithIcons(<GradientEditor value={LINEAR} onChange={() => {}} />);
      expect(radios('Gradient kind')).toContain('Conic');
      expect(radios('Blend space')).toEqual(['sRGB', 'Linear sRGB', 'HSL', 'OKLab', 'OKLCh']);
    });

    it('limits the kinds to the gradients SVG has elements for, and drops the space switch', () => {
      renderWithIcons(<GradientEditor value={LINEAR} svg onChange={() => {}} />);
      expect(radios('Gradient kind')).toEqual(['Linear', 'Radial']);
      expect(screen.queryByRole('radiogroup', { name: 'Blend space' })).toBeNull();
    });

    it('still shows the kind and space a value already has, so it can be switched off them', () => {
      const conic: GradientPaint = { kind: 'conic-gradient', center: { x: 0, y: 0 }, angle: 0, stops: LINEAR.stops, interpolate: 'oklch' };
      renderWithIcons(<GradientEditor value={conic} svg onChange={() => {}} />);
      expect(radios('Gradient kind')).toEqual(['Linear', 'Radial', 'Conic']);
      expect(radios('Blend space')).toEqual(['sRGB', 'OKLCh']);
    });
  });
});

describe('GradientEditor readOnly', () => {
  const value: GradientPaint = {
    kind: 'linear-gradient',
    from: { x: 0, y: 0 },
    to: { x: 100, y: 0 },
    stops: [{ offset: 0, color: '#ff0000ff' }, { offset: 0.5, color: '#00ff00ff' }, { offset: 1, color: '#0000ffff' }],
    units: 'local',
  };

  it('takes readOnly and its reason itself, as a read-only scope gives them', () => {
    const onChange = vi.fn();
    renderWithIcons(<GradientEditor value={value} readOnly readOnlyReason="Locked" onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Gradient stop 2' }), { key: 'Delete' });
    fireEvent.click(screen.getByRole('radio', { name: 'OKLab' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getAllByText('Locked').length).toBeGreaterThan(0);
  });
});

describe('GradientEditor held', () => {
  it.each([['disabled', { disabled: true }], ['read-only', { readOnly: true }]] as const)('commits no stop drag that ends after it turns %s', (_, held) => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const at = (props: object) => <GradientEditor value={LINEAR} onInput={onInput} onChange={onChange} {...props} />;
    const { rerender } = renderWithIcons(at({}));
    const thumb = screen.getByRole('slider', { name: 'Gradient stop 1' });
    stubRect(thumb.parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(thumb, { clientX: 0, clientY: 12, button: 0, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 60, clientY: 12, pointerId: 1 });
    expect(onInput).toHaveBeenCalled();
    rerender(at(held));
    fireEvent.pointerUp(document, { clientX: 60, clientY: 12, pointerId: 1 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("disables a registered editor's kit control in a portal", () => {
    const dispose = registerPaintKind({
      ...getPaintKind('mesh-gradient')!,
      Editor: () => createPortal(<OpacityRange aria-label="Portal" value={1} onChange={() => {}} />, document.body),
    });
    try {
      renderWithIcons(<GradientEditor value={seedMeshPatch('#ff0000ff') as unknown as Paint} disabled onChange={() => {}} />);
      expect(screen.getByLabelText('Portal opacity')).toBeDisabled();
    } finally {
      act(() => { dispose(); });
    }
  });
});
