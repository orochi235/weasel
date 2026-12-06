import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { GradientPaint, GradStop, Paint } from '@weasel-js/paint';
import { asPaint, registerPaintKind, type PaintKind } from '@weasel-js/paint-kinds';
import { renderWithIcons } from '../../testing/withIcons';
import { PaintInput } from './PaintInput';

const LINEAR: GradientPaint = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0 },
  to: { x: 1, y: 0 },
  stops: [
    { offset: 0, color: '#ff0000ff' },
    { offset: 1, color: '#0000ffff' },
  ],
  units: 'bounds',
};

function Host(props: { initial: Paint; kinds?: readonly PaintKind[]; onCommit: (next: Paint | null) => void }) {
  const [value, setValue] = useState<Paint | null>(props.initial);
  return (
    <PaintInput
      value={value}
      kinds={props.kinds}
      onChange={(next) => {
        setValue(next);
        props.onCommit(next);
      }}
    />
  );
}

const clickKind = (label: string): void => {
  fireEvent.click(screen.getByRole('radio', { name: label }));
};

describe('PaintInput — switching kinds', () => {
  const disposers: (() => void)[] = [];
  afterEach(() => {
    // Unmount before disposing, or the removal re-renders a mounted input outside act.
    cleanup();
    while (disposers.length) disposers.pop()?.();
  });

  it('settles on a subject that is not equal to itself', () => {
    renderWithIcons(<PaintInput subject={Number.NaN} value={LINEAR} onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: 'Linear' })).toBeChecked();
  });

  it('never brings back a remembered paint of a kind `kinds` leaves out', () => {
    const onCommit = vi.fn();
    const image = { kind: 'image', src: 'data:image/png;base64,AAAA', units: 'bounds' } as Paint;
    renderWithIcons(<Host initial={image} kinds={['solid', 'hatch']} onCommit={onCommit} />);
    clickKind('Solid');
    clickKind('Pattern');
    expect(onCommit.mock.calls.at(-1)?.[0]).toMatchObject({ kind: 'hatch' });
  });

  it("converts a gradient into a family's first member, carrying its stops", () => {
    const member = (id: string) => registerPaintKind({
      id,
      label: id,
      family: { id: 'ramp', label: 'Ramp' },
      seed: (color) => asPaint({ kind: id, stops: [{ offset: 0, color }] }),
      colorOf: () => undefined,
      stopsOf: (paint) => (paint as unknown as { stops: GradStop[] }).stops,
      fromStops: (stops) => asPaint({ kind: id, stops }),
    });
    disposers.push(member('ramp-a'), member('ramp-b'));
    const onCommit = vi.fn();
    renderWithIcons(<Host initial={LINEAR} onCommit={onCommit} />);
    clickKind('Ramp');
    expect(onCommit.mock.calls.at(-1)?.[0]).toMatchObject({ kind: 'ramp-a', stops: LINEAR.stops });
  });
});
