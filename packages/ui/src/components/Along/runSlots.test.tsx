import { act } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { createContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { arcShape, lineShape, trackRun } from '@weasel-js/geom';
import { bendAt, insideOf } from './runBend';
import { createRunSlots, RUN_HOST, useRunSlot, useRunSlotHost, type RunSlots } from './runSlots';

const realOffset = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')!;
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 20 });
});
afterAll(() => Object.defineProperty(HTMLElement.prototype, 'offsetWidth', realOffset));
afterEach(cleanup);

const run = trackRun(lineShape({ x: 0, y: 0 }, { x: 100, y: 0 }));
const ChipSlots = createContext<RunSlots | null>(null);
const OtherSlots = createContext<RunSlots | null>(null);

/** A host that renders none of its chips: they come in as children and find their places by key. */
function Row({ children, tag: Tag = 'div', along = run }: { children: ReactNode; tag?: 'div' | 'section'; along?: typeof run }) {
  const root = useRef<HTMLDivElement>(null);
  const slots = useMemo(() => createRunSlots(), []);
  useRunSlotHost({ slots, root, run: along, gap: 10, align: 'start' });
  return (
    <Tag ref={root} {...{ [RUN_HOST]: '' }}>
      <ChipSlots.Provider value={slots}>{children}</ChipSlots.Provider>
    </Tag>
  );
}

function Chip({ id, family = ChipSlots }: { id: string; family?: typeof ChipSlots }) {
  const slot = useRunSlot(family, id);
  return <span data-testid={id} {...slot}>{id}</span>;
}

/** A chip that replaces its own element, same key, in a commit of its own when `swapped.swap` is called. */
const swapped = { swap: (): void => {} };
function Swapped() {
  const [n, setN] = useState(0);
  swapped.swap = () => setN((m) => m + 1);
  return <Chip key={n} id="a" />;
}

const x = (id: string) => screen.getByTestId(id).style.getPropertyValue('--at-x');

describe('run slots', () => {
  test('parts the host does not render take their places by key, in document order, however deep', () => {
    render(
      <Row>
        <Chip id="a" />
        <div><Chip id="b" /></div>
        <Chip id="c" />
      </Row>,
    );
    expect(['a', 'b', 'c'].map(x)).toEqual(['10px', '40px', '70px']);
  });

  test('a slot held at the end reports that endpoint’s inside edge', () => {
    const ending = trackRun(arcShape({ center: { x: 100, y: 100 }, radius: 25, start: 0, end: 89, direction: 'cw' }));
    render(<Row along={ending}><Chip id="a" /><Chip id="b" /><Chip id="c" /></Row>);
    const item = screen.getByTestId('c');
    expect(item).toHaveAttribute('data-clipped', 'past');
    expect(Number(item.getAttribute('data-run-at'))).toBeCloseTo(70);
    expect(item).toHaveAttribute('data-inside', insideOf(ending, 1));
    expect(insideOf(ending, 70 / ending.length)).not.toBe(insideOf(ending, 1));
  });

  test('a detached root withdraws its places until it returns', () => {
    const slots = createRunSlots();
    function Host({ shown }: { shown: boolean }) {
      const root = useRef<HTMLDivElement>(null);
      const host = useRunSlotHost({ slots, root, run, gap: 10, align: 'start' });
      return (
        <>
          <output data-testid="keys">{host.keys.join(',')}</output>
          {shown && <div ref={root}><span data-run-slot="a">a</span></div>}
        </>
      );
    }
    const { rerender } = render(<Host shown />);
    expect(slots.current()?.has('a')).toBe(true);
    rerender(<Host shown={false} />);
    expect(slots.current()).toBeNull();
    expect(screen.getByTestId('keys')).toBeEmptyDOMElement();
    rerender(<Host shown />);
    expect(slots.current()?.has('a')).toBe(true);
    expect(screen.getByTestId('keys')).toHaveTextContent('a');
  });

  test('a replacement root observes later DOM reorders', async () => {
    const children = <><Chip id="a" /><Chip id="b" /></>;
    const { rerender } = render(<Row>{children}</Row>);
    await act(async () => { rerender(<Row tag="section">{children}</Row>); });
    const a = screen.getByTestId('a');
    await act(async () => {
      a.parentElement!.append(a);
    });
    expect([x('b'), x('a')]).toEqual(['10px', '40px']);
  });

  test('a new nested host releases its slots from the outer row', async () => {
    await act(async () => { render(<Row><div data-testid="nest"><Chip id="a" /></div><Chip id="b" /></Row>); });
    expect(x('b')).toBe('40px');
    await act(async () => {
      screen.getByTestId('nest').setAttribute(RUN_HOST, '');
    });
    expect(x('b')).toBe('10px');
  });

  test('a part that moves in the document moves on the run', () => {
    const { rerender } = render(<Row><Chip key="a" id="a" /><Chip key="b" id="b" /></Row>);
    rerender(<Row><Chip key="b" id="b" /><Chip key="a" id="a" /></Row>);
    expect([x('b'), x('a')]).toEqual(['10px', '40px']);
  });

  test("a part of another family, or outside any host, draws as it would off a run", () => {
    render(
      <>
        <Row><Chip id="a" /><Chip id="z" family={OtherSlots} /></Row>
        <Chip id="out" />
      </>,
    );
    expect(x('z')).toBe('');
    expect(screen.getByTestId('z')).not.toHaveAttribute('data-run-slot');
    expect(screen.getByTestId('out')).not.toHaveAttribute('data-run-slot');
    expect(x('a')).toBe('10px');
  });
});

describe('a host nested in another of the same keys', () => {
  test('each lays out its own slots, a slot that is itself a host with the outer ones', () => {
    function HostChip() {
      const slot = useRunSlot(ChipSlots, 'b');
      return <div data-testid="b" {...slot}><Row><Chip id="a" /><Chip id="b" /></Row></div>;
    }
    render(<Row><Chip id="a" /><HostChip /><Chip id="c" /></Row>);
    const xs = (id: string) => screen.getAllByTestId(id).map((el) => el.style.getPropertyValue('--at-x'));
    expect(xs('a')).toEqual(['10px', '10px']);
    expect(xs('b')).toEqual(['40px', '40px']);
    expect(xs('c')).toEqual(['70px']);
  });
});

describe('slot host thickness', () => {
  function Thick({ children }: { children: ReactNode }) {
    const root = useRef<HTMLDivElement>(null);
    const slots = useMemo(() => createRunSlots(), []);
    const host = useRunSlotHost({ slots, root, run, gap: 10, align: 'start' });
    return (
      <div ref={root} data-testid="host" data-thickness={host.thickness} {...{ [RUN_HOST]: '' }}>
        <ChipSlots.Provider value={slots}>{children}</ChipSlots.Provider>
      </div>
    );
  }

  test('follows a slot that grows taller with no commit of the host', () => {
    const fire: (() => void)[] = [];
    vi.stubGlobal('ResizeObserver', class {
      constructor(cb: () => void) { fire.push(cb); }
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    let height = 12;
    const realHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!;
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => height });
    try {
      render(<Thick><Chip id="a" /></Thick>);
      expect(screen.getByTestId('host')).toHaveAttribute('data-thickness', '12');
      height = 18;
      act(() => {
        for (const cb of fire) cb();
      });
      expect(screen.getByTestId('host')).toHaveAttribute('data-thickness', '18');
    } finally {
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', realHeight);
      vi.unstubAllGlobals();
    }
  });

  test('watches the size of a slot replaced under the same key in its own commit', async () => {
    const watched = new Set<Element>();
    const fire: (() => void)[] = [];
    vi.stubGlobal('ResizeObserver', class {
      constructor(cb: () => void) { fire.push(cb); }
      observe(el: Element) { watched.add(el); }
      unobserve(el: Element) { watched.delete(el); }
      disconnect() {}
    });
    try {
      render(<Thick><Swapped /></Thick>);
      const first = screen.getByTestId('a');
      expect(watched.has(first)).toBe(true);
      await act(async () => swapped.swap());
      const next = screen.getByTestId('a');
      expect(next).not.toBe(first);
      expect(watched.has(next)).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('bendAt and insideOf', () => {
  const top = trackRun(arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 300, end: 60 }));
  const bottom = trackRun(arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 240, end: 120, direction: 'ccw' }));
  test('a top arc bends away from its items, which face the inside with their bottoms', () => {
    expect(bendAt(top, 0.5)).toBe(-1);
    expect(insideOf(top, 0.5)).toBe('bottom');
  });
  test('a bottom arc bends toward its items, which face the inside with their tops', () => {
    expect(bottom.flipped).toBe(true);
    expect(bendAt(bottom, 0.5)).toBe(1);
    expect(insideOf(bottom, 0.5)).toBe('top');
  });
  test('a line does not bend', () => {
    expect(bendAt(run, 0.5)).toBe(0);
    expect(insideOf(run, 0.5)).toBe('bottom');
  });
  test('an item partly past the end of an arc reads its inside edge where it is drawn, turned upright there', () => {
    const ending = trackRun(arcShape({ center: { x: 100, y: 100 }, radius: 50, start: 0, end: 89, direction: 'cw' }));
    expect(insideOf(ending, 0.9)).toBe('bottom');
    // 92 degrees, just past 3 o'clock: the item has turned upright, so its top faces the center.
    expect(insideOf(ending, 92 / 89)).toBe('top');
    expect(insideOf(ending, 92 / 89, 'extend')).toBe('bottom');
  });

  test('parts whose keys join to the same string as the ones before them still take places of their own', () => {
    const view = render(<Row><Chip id={'a\nb'} /></Row>);
    view.rerender(<Row><Chip id="a" /><Chip id="b" /></Row>);
    expect(x('a')).not.toBe('');
    expect(x('b')).not.toBe(x('a'));
  });
});
