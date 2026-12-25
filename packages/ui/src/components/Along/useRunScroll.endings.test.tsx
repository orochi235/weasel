/** Every way a drag that scrolls a run ends, and where each leaves the run. */
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useControlDrags } from '@weasel-js/routing/react';
import { lineShape, runPlaces, trackRun } from '@weasel-js/geom';
import { useRunScroll } from './useRunScroll';

afterEach(cleanup);

// Five items 20 long with 15 between run to 160 along a run 100 long, so it scrolls 60; jsdom puts every box at (0, 0).
const run = trackRun(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 }));
const lengths = [20, 20, 20, 20, 20];

/** A control with a drag of its own. */
function Knob() {
  const ref = useRef<HTMLDivElement>(null);
  useControlDrags(ref, [{ id: 'knob', label: 'Knob', opens: 'press', begin: () => ({ move: () => {}, end: () => {} }) }]);
  return <div ref={ref} data-testid="knob" />;
}

function setup() {
  const clicked = vi.fn();
  function Row({ keys = ['a', 'b', 'c', 'd', 'e'] }: { keys?: string[] }) {
    const root = useRef<HTMLDivElement>(null);
    const { offset, ...handlers } = useRunScroll({
      root, keyOf: (el) => el.getAttribute('data-run-item'), run, total: 160,
      placements: new Map(runPlaces(lengths, 15, run.length, 'start', 0).map((spot, i) => [keys[i]!, { center: spot.center, length: lengths[i]!, past: 'hold' }])),
    });
    return (
      <div ref={root} data-testid="run" data-offset={offset} {...handlers}>
        {keys.map((key) => <button key={key} type="button" data-run-item={key} onClick={clicked}>{key}</button>)}
        <Knob />
      </div>
    );
  }
  const view = render(<Row />);
  return {
    clicked, offset: () => Number(screen.getByTestId('run').dataset.offset), unmount: view.unmount,
    draw: (keys: string[]) => { view.rerender(<Row keys={keys} />); },
  };
}

const at = (clientX: number, buttons = 1) => ({ pointerId: 1, pointerType: 'mouse', button: 0, buttons, clientX, clientY: 0 });
const item = () => screen.getByText('b');
const move = (x: number) => fireEvent.pointerMove(document, at(x));
const release = (x: number) => fireEvent.pointerUp(document, at(x, 0));

describe('a drag along a run', () => {
  it('leaves the run where it was let go, and swallows its click', () => {
    const { offset, clicked } = setup();
    fireEvent.pointerDown(item(), at(50));
    move(40);
    move(30);
    release(30);
    fireEvent.click(item());
    expect([offset(), clicked.mock.calls.length]).toEqual([20, 0]);
    move(10);
    expect(offset()).toBe(20);
  });

  it('leaves the run where it was let go, though no move reached there first', () => {
    const { offset } = setup();
    fireEvent.pointerDown(item(), at(50));
    release(20);
    expect(offset()).toBe(30);
  });

  it('does not scroll the run from a control that drags', () => {
    const { offset } = setup();
    fireEvent.pointerDown(screen.getByTestId('knob'), at(50));
    move(20);
    release(20);
    expect(offset()).toBe(0);
  });

  it('let go in place scrolls nothing and leaves the click', () => {
    const { offset, clicked } = setup();
    fireEvent.pointerDown(item(), at(50));
    release(52);
    fireEvent.click(item());
    expect([offset(), clicked.mock.calls.length]).toEqual([0, 1]);
  });

  it('scrolls immediately when a drag reverses at the end', () => {
    const { offset } = setup();
    fireEvent.pointerDown(item(), at(50));
    move(-50);
    expect(offset()).toBe(60);
    move(-30);
    expect(offset()).toBe(40);
    release(-30);
  });

  it('puts the run back on Escape', () => {
    const { offset } = setup();
    fireEvent.pointerDown(item(), at(50));
    move(20);
    expect(offset()).toBe(30);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(offset()).toBe(0);
    move(10);
    release(10);
    expect(offset()).toBe(0);
  });

  it.each<[string, () => void]>([
    ['a window blur', () => { fireEvent.blur(window); }],
    ['a lost pointer', () => { fireEvent.pointerCancel(document, { pointerId: 1 }); }],
    ['a new press of the same pointer', () => { fireEvent.pointerDown(document.body, at(0)); }],
  ])('leaves the run where it was on %s, and hears no more of the pointer', (_, interrupt) => {
    const { offset } = setup();
    fireEvent.pointerDown(item(), at(50));
    move(20);
    interrupt();
    expect(offset()).toBe(30);
    move(0);
    release(0);
    expect(offset()).toBe(30);
  });

  it('leaves the run where it was for a release the page never saw, wherever the pointer comes back', () => {
    const { offset } = setup();
    fireEvent.pointerDown(item(), at(50));
    fireEvent.pointerMove(document, at(0, 0));
    expect(offset()).toBe(0);
    fireEvent.pointerDown(item(), at(50));
    move(20);
    fireEvent.pointerMove(document, at(0, 0));
    expect(offset()).toBe(30);
  });

  it('ends with the row, letting the pointer go', () => {
    const { unmount } = setup();
    const root = screen.getByTestId('run');
    const letGo = root.releasePointerCapture = vi.fn();
    fireEvent.pointerDown(item(), at(50));
    move(20);
    unmount();
    expect(letGo).toHaveBeenCalledWith(1);
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(true);
  });

  it('gives way to a second finger, from where the first has the run', () => {
    const { offset } = setup();
    const finger = (pointerId: number, x: number, buttons = 1) => ({ ...at(x, buttons), pointerId, pointerType: 'touch' });
    fireEvent.pointerDown(item(), finger(1, 50));
    fireEvent.pointerMove(document, finger(1, 30));
    fireEvent.pointerDown(item(), finger(2, 60));
    fireEvent.pointerMove(document, finger(1, 0));
    expect(offset()).toBe(20);
    fireEvent.pointerMove(document, finger(2, 50));
    expect(offset()).toBe(30);
    fireEvent.pointerUp(document, finger(1, 0, 0));
    fireEvent.pointerUp(document, finger(2, 50, 0));
    expect(offset()).toBe(30);
  });

  it('outlives the item it began on', () => {
    const { offset, draw } = setup();
    fireEvent.pointerDown(item(), at(50));
    move(40);
    draw(['a', 'c', 'd', 'e']);
    move(30);
    release(30);
    expect(offset()).toBe(20);
  });

  // PROXY: jsdom's capture has no consequence. In a browser, capture at the press would take the pressed item's click.
  it('captures the pointer once it scrolls and not at the press', () => {
    setup();
    const capture = screen.getByTestId('run').setPointerCapture = vi.fn();
    fireEvent.pointerDown(item(), at(50));
    expect(capture).not.toHaveBeenCalled();
    move(30);
    expect(capture).toHaveBeenCalledWith(1);
    release(30);
  });
});
