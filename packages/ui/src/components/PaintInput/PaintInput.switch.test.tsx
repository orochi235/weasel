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
      fromStops: ({ stops }) => asPaint({ kind: id, stops }),
    });
    disposers.push(member('ramp-a'), member('ramp-b'));
    const onCommit = vi.fn();
    renderWithIcons(<Host initial={LINEAR} onCommit={onCommit} />);
    clickKind('Ramp');
    expect(onCommit.mock.calls.at(-1)?.[0]).toMatchObject({ kind: 'ramp-a', stops: LINEAR.stops });
  });

  it('converts from the paint the owner applied, not the one picked, when a switch finishes a pick', () => {
    const commits: (Paint | null)[] = [];
    // An owner that snaps every color it is given to red, and says so.
    function Snapping() {
      const [value, setValue] = useState<Paint | null>({ kind: 'solid', color: '#112233ff' });
      return (
        <PaintInput
          value={value}
          onChange={(next) => {
            const applied: Paint | null = next !== null && (next.kind ?? 'solid') === 'solid' ? { kind: 'solid', color: '#ff0000ff' } : next;
            commits.push(applied);
            setValue(applied);
            return applied;
          }}
        />
      );
    }
    const { container } = renderWithIcons(<Snapping />);
    fireEvent.input(container.querySelector('input[type="color"]')!, { target: { value: '#445566' } });
    clickKind('Linear');
    const gradient = commits.at(-1) as GradientPaint;
    expect(gradient.kind).toBe('linear-gradient');
    expect(gradient.stops.map((stop) => stop.color.toLowerCase().slice(0, 7))).toContain('#ff0000');
    expect(gradient.stops.map((stop) => stop.color.toLowerCase().slice(0, 7))).not.toContain('#445566');
  });
});

