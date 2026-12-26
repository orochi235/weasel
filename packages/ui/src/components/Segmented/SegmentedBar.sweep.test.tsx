import { afterEach, describe, it, expect } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { SegmentedBar } from './SegmentedBar';
import type { SegmentSweep } from './segmentSweep';
import { arcShape, lineShape, type TrackShape } from '@weasel-js/geom';
import { Along } from '../Along';

const ITEMS = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
  { value: 'c', label: 'C', disabled: true },
  { value: 'd', label: 'D' },
  { value: 'e', label: 'E' },
];

afterEach(() => { delete (document as { elementFromPoint?: unknown }).elementFromPoint; });

function Bar({ initial = [], sweep = true, refill, seen }: { initial?: string[]; sweep?: SegmentSweep<string>; refill?: boolean; seen: string[][] }) {
  const [value, setValue] = useState<string[]>(initial);
  return (
    <SegmentedBar
      mode="multiple"
      items={ITEMS}
      value={value}
      sweep={sweep}
      refill={refill}
      onChange={(next) => { seen.push(next); setValue(next); }}
      aria-label="cells"
    />
  );
}

const CELLS = Array.from({ length: 9 }, (_, i) => ({ value: String(i), label: String(i) }));

/** Nine cells wrapped three to a row. */
function Grid({ seen }: { seen: string[][] }) {
  const [value, setValue] = useState<string[]>([]);
  return (
    <SegmentedBar mode="multiple" columns={3} sweep items={CELLS} value={value}
      onChange={(next) => { seen.push(next); setValue(next); }} aria-label="grid" />
  );
}

/** The bar laid along `shape`. */
const Swept = ({ shape, seen }: { shape: TrackShape; seen: string[][] }) => <Along shape={shape}><Bar seen={seen} /></Along>;

/** Lays the buttons out as 10px columns and returns a pointer driver. */
function setup(props: Omit<Parameters<typeof Bar>[0], 'seen'>) {
  const seen: string[][] = [];
  const utils = render(<Bar {...props} seen={seen} />);
  const buttons = utils.getAllByRole('button');
  document.elementFromPoint = (x: number) => buttons[Math.floor(x / 10)] ?? null;
  const fire = (type: string, x: number, init: PointerEventInit = {}): void => {
    const el = buttons[Math.floor(x / 10)] ?? buttons[0]!;
    act(() => {
      el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5, ...init }));
    });
  };
  const pressed = () => buttons.map((b) => b.getAttribute('aria-pressed'));
  return { seen, buttons, fire, pressed };
}

describe('SegmentedBar sweep', () => {
  it('turns on every segment a drag reaches from an off one, skipping a disabled one', () => {
    const { fire, pressed } = setup({});
    fire('pointerdown', 5);
    fire('pointermove', 15);
    fire('pointermove', 45);
    fire('pointerup', 45);
    expect(pressed()).toEqual(['true', 'true', 'false', 'true', 'true']);
  });

  it('with refill, turns on every usable segment as a drag that left none on ends', () => {
    const { fire, pressed } = setup({ initial: ['a', 'b'], refill: true });
    fire('pointerdown', 5);
    fire('pointermove', 15);
    expect(pressed()).toEqual(['false', 'false', 'false', 'false', 'false']);
    fire('pointerup', 15);
    expect(pressed()).toEqual(['true', 'true', 'false', 'true', 'true']);
  });

  it('turns off every segment a drag reaches from an on one', () => {
    const { fire, pressed } = setup({ initial: ['a', 'b', 'e'] });
    fire('pointerdown', 5);
    fire('pointermove', 45);
    fire('pointerup', 45);
    expect(pressed()).toEqual(['false', 'false', 'false', 'false', 'false']);
  });

  it('leaves a click in place a click: one toggle', () => {
    const { seen, buttons } = setup({});
    act(() => {
      buttons[1]!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: 15, clientY: 5 }));
      buttons[1]!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, button: 0, clientX: 15, clientY: 5 }));
    });
    fireEvent.click(buttons[1]!, { detail: 1 });
    expect(seen).toEqual([['b']]);
  });

  it('does not take the click a sweep ends with for a toggle', () => {
    const { seen, fire, buttons } = setup({});
    fire('pointerdown', 5);
    fire('pointermove', 15);
    fire('pointerup', 15);
    fireEvent.click(buttons[1]!, { detail: 1 });
    expect(seen).toEqual([['a', 'b']]);
  });

  it('draws a sweep for a caller with no onInput, and reports it once as it is released', () => {
    const { seen, fire, pressed } = setup({});
    fire('pointerdown', 5);
    fire('pointermove', 15);
    expect(pressed()).toEqual(['true', 'true', 'false', 'false', 'false']);
    expect(seen).toEqual([]);
    fire('pointerup', 15);
    expect(seen).toEqual([['a', 'b']]);
    expect(pressed()).toEqual(['true', 'true', 'false', 'false', 'false']);
  });

  it('reports nothing through onChange for a canceled sweep', () => {
    const { seen, fire } = setup({ initial: ['e'] });
    fire('pointerdown', 5);
    fire('pointermove', 35);
    fire('pointercancel', 35);
    expect(seen).toEqual([]);
  });

  it('puts the value back when the sweep is canceled', () => {
    const { fire, pressed } = setup({ initial: ['e'] });
    fire('pointerdown', 5);
    fire('pointermove', 35);
    fire('pointercancel', 35);
    expect(pressed()).toEqual(['false', 'false', 'false', 'false', 'true']);
  });

  it('does not take the click a held release makes after the sweep is canceled for a toggle', async () => {
    const { seen, fire, buttons, pressed } = setup({});
    fire('pointerdown', 5);
    fire('pointermove', 15);
    fire('pointermove', 5);
    act(() => { window.dispatchEvent(new Event('blur')); });
    expect(pressed()).toEqual(['false', 'false', 'false', 'false', 'false']);
    await act(() => new Promise((r) => setTimeout(r, 10)));
    fire('pointerup', 5, { buttons: 0 });
    fireEvent.click(buttons[0]!, { detail: 1 });
    expect(pressed()).toEqual(['false', 'false', 'false', 'false', 'false']);
    await act(() => new Promise((r) => setTimeout(r, 0)));
    const before = seen.length;
    fireEvent.click(buttons[0]!, { detail: 1 });
    expect(seen.length).toBe(before + 1);
    expect(pressed()[0]).toBe('true');
  });

  it('sweeps across the rows of a wrapped bar, along the line the drag takes', () => {
    const seen: string[][] = [];
    const utils = render(<Grid seen={seen} />);
    const buttons = utils.getAllByRole('button');
    // Three 10px columns by three 10px rows.
    document.elementFromPoint = (x: number, y: number) => buttons[Math.floor(y / 10) * 3 + Math.floor(x / 10)] ?? null;
    const at = (type: string, x: number, y: number): void => {
      act(() => {
        buttons[0]!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: y }));
      });
    };
    // Corner to corner, one move: the diagonal's cells, nothing beside them.
    at('pointerdown', 5, 5);
    at('pointermove', 25, 25);
    at('pointerup', 25, 25);
    expect(seen.at(-1)).toEqual(['0', '4', '8']);
  });

  it('asks a sweep function per press, with the modifiers held', () => {
    const { fire, pressed } = setup({ sweep: (p) => p.modifiers.shift });
    fire('pointerdown', 5);
    fire('pointermove', 25);
    fire('pointerup', 25);
    expect(pressed()).toEqual(['false', 'false', 'false', 'false', 'false']);
    fire('pointerdown', 5, { shiftKey: true });
    fire('pointermove', 25, { shiftKey: true });
    fire('pointerup', 25, { shiftKey: true });
    expect(pressed()).toEqual(['true', 'true', 'false', 'false', 'false']);
  });

  it('solos the segments an Alt-drag reaches', () => {
    const { fire, pressed } = setup({ initial: ['d', 'e'] });
    fire('pointerdown', 5, { altKey: true });
    fire('pointermove', 15, { altKey: true });
    fire('pointerup', 15, { altKey: true });
    expect(pressed()).toEqual(['true', 'true', 'false', 'false', 'false']);
  });

  it('solos a segment on an Alt-click, and turns every one back on with a second', () => {
    const { pressed, buttons } = setup({ initial: ['d', 'e'] });
    fireEvent.click(buttons[4]!, { altKey: true });
    expect(pressed()).toEqual(['false', 'false', 'false', 'false', 'true']);
    fireEvent.click(buttons[4]!, { altKey: true });
    expect(pressed()).toEqual(['true', 'true', 'false', 'true', 'true']);
  });

  it('still sweeps after the row it lies in turns from straight to curved', () => {
    const seen: string[][] = [];
    const utils = render(<Swept seen={seen} shape={lineShape({ x: 0, y: 0 }, { x: 200, y: 0 })} />);
    utils.rerender(<Swept seen={seen} shape={arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 300, end: 60 })} />);
    const buttons = utils.getAllByRole('button');
    document.elementFromPoint = (x: number) => buttons[Math.floor(x / 10)] ?? null;
    for (const [type, x] of [['pointerdown', 5], ['pointermove', 15], ['pointerup', 15]] as const) {
      act(() => { buttons[0]!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5 })); });
    }
    expect(seen.at(-1)).toEqual(['a', 'b']);
  });

  it('puts the value back on Escape, and takes no later move or release for a step', async () => {
    const { seen, fire, buttons, pressed } = setup({ initial: ['e'] });
    fire('pointerdown', 5);
    fire('pointermove', 15);
    fire('pointermove', 5);
    act(() => { buttons[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    expect(pressed()).toEqual(['false', 'false', 'false', 'false', 'true']);
    fire('pointermove', 35);
    await act(() => new Promise((r) => setTimeout(r, 10)));
    fire('pointerup', 5, { buttons: 0 });
    fireEvent.click(buttons[0]!, { detail: 1 });
    expect(pressed()).toEqual(['false', 'false', 'false', 'false', 'true']);
    await act(() => new Promise((r) => setTimeout(r, 0)));
    const before = seen.length;
    fireEvent.click(buttons[0]!, { detail: 1 });
    expect(seen.length).toBe(before + 1);
  });

  it('keeps an Escape-canceled sweep\'s click guarded through another pointer\'s press and release on the bar', async () => {
    const { seen, fire, buttons, pressed } = setup({});
    fire('pointerdown', 5);
    fire('pointermove', 15);
    const root = buttons[0]!.parentElement!;
    act(() => {
      root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2, button: 0, buttons: 1, clientX: 100, clientY: 5 }));
      root.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 2, button: 0, clientX: 100, clientY: 5 }));
    });
    act(() => { buttons[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    expect(pressed()).toEqual(['false', 'false', 'false', 'false', 'false']);
    await act(() => new Promise((r) => setTimeout(r, 10)));
    const before = seen.length;
    fire('pointerup', 5, { buttons: 0 });
    fireEvent.click(buttons[0]!, { detail: 1 });
    expect(seen.length).toBe(before);
    expect(pressed()[0]).toBe('false');
  });

  it('lets a keyboard click through while a canceled sweep\'s pointer is still down', () => {
    const { fire, buttons, pressed } = setup({});
    fire('pointerdown', 5);
    fire('pointermove', 15);
    act(() => { buttons[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    fireEvent.click(buttons[3]!, { detail: 0 });
    expect(pressed()[3]).toBe('true');
    fire('pointerup', 5, { buttons: 0 });
  });
});

/** A text-style bar whose selection disagrees on Italic: it holds the styles every node has, and the ones only some
 *  have as `mixedValues`, which a finished edit resolves and a canceled one keeps. `preview` takes each step through
 *  `onInput`. */
function Styles({ preview, log }: { preview: boolean; log: string[] }) {
  const [value, setValue] = useState<string[]>(['bold']);
  const [mixed, setMixed] = useState<string[]>(['italic']);
  const [held, setHeld] = useState<{ value: string[] } | null>(null);
  return (
    <SegmentedBar
      mode="multiple"
      sweep
      items={[{ value: 'bold', label: 'B' }, { value: 'italic', label: 'I' }, { value: 'under', label: 'U' }]}
      value={value}
      mixedValues={mixed}
      onChange={(next) => { log.push(`change ${next.join(' ')}`); setValue(next); setMixed((m) => m.filter((v) => !next.includes(v))); setHeld(null); }}
      {...(preview ? { onInput: (next: string[]) => { log.push(`input ${next.join(' ')}`); setHeld((h) => h ?? { value }); setValue(next); } } : {})}
      onCancel={() => { log.push('cancel'); if (held) setValue(held.value); setHeld(null); }}
      aria-label="styles"
    />
  );
}

describe('SegmentedBar sweep over a mixed segment', () => {
  for (const preview of [false, true]) {
    it(`puts a mixed segment back mixed on Escape, with onCancel alone (${preview ? 'onInput' : 'commit-only'})`, () => {
      const log: string[] = [];
      const utils = render(<Styles preview={preview} log={log} />);
      const buttons = utils.getAllByRole('button');
      document.elementFromPoint = (x: number) => buttons[Math.floor(x / 10)] ?? null;
      const fire = (type: string, x: number): void => {
        act(() => {
          (buttons[Math.floor(x / 10)] ?? buttons[0]!).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5 }));
        });
      };
      const pressed = () => buttons.map((b) => b.getAttribute('aria-pressed'));
      expect(pressed()).toEqual(['true', 'mixed', 'false']);
      fire('pointerdown', 15);
      fire('pointermove', 25);
      expect(pressed()).toEqual(['true', 'true', 'true']);
      act(() => { buttons[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
      expect(pressed()).toEqual(['true', 'mixed', 'false']);
      expect(log).toEqual(preview ? ['input bold italic', 'input bold italic under', 'cancel'] : ['cancel']);
      fire('pointerup', 25);
    });
  }
});
