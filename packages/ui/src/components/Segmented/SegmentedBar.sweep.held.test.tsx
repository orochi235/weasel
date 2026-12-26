import { afterEach, describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { SegmentedBar } from './SegmentedBar';

afterEach(() => { delete (document as { elementFromPoint?: unknown }).elementFromPoint; });

/** A controlled 'multiple' bar of a, b, c whose `a` and the whole bar can be disabled from outside, each step it
 *  previews pushed onto `seen`. */
function Bar({ value, aOff, held, seen }: { value: string[]; aOff?: boolean; held?: boolean; seen: string[][] }) {
  return (
    <SegmentedBar
      mode="multiple"
      sweep
      aria-label="cells"
      disabled={held}
      items={[{ value: 'a', label: 'A', disabled: aOff }, { value: 'b', label: 'B' }, { value: 'c', label: 'C' }]}
      value={value}
      onChange={() => {}}
      onInput={(next) => { seen.push(next); }}
    />
  );
}

function setup(value: string[]) {
  const seen: string[][] = [];
  const utils = render(<Bar value={value} seen={seen} />);
  const buttons = utils.getAllByRole('button');
  document.elementFromPoint = (x: number) => buttons[Math.floor(x / 10)] ?? null;
  const fire = (type: string, x: number, altKey = false): void => {
    act(() => {
      buttons[0]!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5, altKey }));
    });
  };
  return { seen, utils, fire };
}

describe('SegmentedBar sweep over a segment held after the press', () => {
  it('leaves the pressed segment alone when it is disabled before the drag crosses the threshold', () => {
    const { seen, utils, fire } = setup([]);
    fire('pointerdown', 5);
    utils.rerender(<Bar value={[]} aOff seen={seen} />);
    fire('pointermove', 15);
    expect(seen).toEqual([['b']]);
  });

  it('leaves the pressed segment alone on an Alt-sweep when it is disabled before the threshold', () => {
    const { seen, utils, fire } = setup(['c']);
    fire('pointerdown', 5, true);
    utils.rerender(<Bar value={['c']} aOff seen={seen} />);
    fire('pointermove', 15, true);
    expect(seen.every((v) => !v.includes('a'))).toBe(true);
    expect(seen.at(-1)).toEqual(['b']);
  });

  it('changes nothing when the whole bar is disabled between the press and the threshold', () => {
    const { seen, utils, fire } = setup([]);
    fire('pointerdown', 5);
    utils.rerender(<Bar value={[]} held seen={seen} />);
    fire('pointermove', 15);
    fire('pointermove', 25);
    expect(seen).toEqual([]);
  });
});

describe('SegmentedBar touch-action marker', () => {
  it('marks a straight bar as sweeping only while some segment can be swept', () => {
    const seen: string[][] = [];
    const { rerender } = render(<Bar value={[]} seen={seen} />);
    expect(screen.getByRole('group')).toHaveAttribute('data-sweeps');
    rerender(<Bar value={[]} held seen={seen} />);
    expect(screen.getByRole('group')).not.toHaveAttribute('data-sweeps');
  });
});
