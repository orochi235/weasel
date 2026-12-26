import { act, render } from '@testing-library/react';
import { Suspense, startTransition, use, useEffect, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { type AutoReports, advanced, type Epochs, useAutoReports } from './autoReports';

const never = new Promise<never>(() => {});

function Stalls({ on }: { on: boolean }) {
  if (on) use(never);
  return null;
}

it('keeps a report through a render React abandons with its path pinned', async () => {
  const auto = new Set(['count']);
  const seen: { reports?: AutoReports; report?: (path: string, value: unknown) => void } = {};
  let set!: (next: { auto: ReadonlySet<string>; stall: boolean }) => void;
  function Host() {
    const [props, setProps] = useState<{ auto: ReadonlySet<string>; stall: boolean }>({
      auto,
      stall: false,
    });
    set = setProps;
    const { reports, report } = useAutoReports(props.auto);
    seen.reports = reports;
    seen.report = report;
    return <Stalls on={props.stall} />;
  }
  render(
    <Suspense fallback={null}>
      <Host />
    </Suspense>,
  );
  act(() => seen.report?.('count', 7));
  expect(seen.reports?.get('count')).toBe(7);
  // A transition pins the path and stalls, so React renders it and holds it back; an urgent update then puts back
  // the auto set the committed tree already has.
  await act(async () => startTransition(() => set({ auto: new Set(), stall: true })));
  act(() => set({ auto, stall: false }));
  expect(seen.reports?.get('count')).toBe(7);
});

describe('a report', () => {
  type Seen = { reports?: AutoReports; report?: (path: string, value: unknown) => void };
  function mount(count: () => number) {
    const seen: Seen = {};
    let setAuto!: (next: ReadonlySet<string>) => void;
    function Host() {
      const [auto, set] = useState<ReadonlySet<string>>(new Set(['count']));
      setAuto = set;
      const { reports, report } = useAutoReports(auto);
      seen.reports = reports;
      seen.report = report;
      const built = count();
      // The README's effect.
      useEffect(() => report('count', built), [report, built]);
      return null;
    }
    render(<Host />);
    return { seen, setAuto: (next: string[]) => act(() => setAuto(new Set(next))) };
  }

  it('is made afresh by the documented effect after a pin and unpin with the result unchanged', () => {
    const { seen, setAuto } = mount(() => 12);
    expect(seen.reports?.get('count')).toBe(12);
    setAuto([]);
    expect(seen.reports?.get('count')).toBeUndefined();
    setAuto(['count']);
    expect(seen.reports?.get('count')).toBe(12);
  });

  it('from an earlier auto stretch, arriving late, is dropped', () => {
    const { seen, setAuto } = mount(() => 12);
    const stale = seen.report;
    setAuto([]);
    setAuto(['count']);
    act(() => seen.report?.('count', 20));
    act(() => stale?.('count', 99));
    expect(seen.reports?.get('count')).toBe(20);
    act(() => stale?.('count', undefined));
    expect(seen.reports?.get('count')).toBe(20);
  });

  it('made while its path is pinned is not held', () => {
    const { seen, setAuto } = mount(() => 12);
    setAuto([]);
    act(() => seen.report?.('count', 5));
    setAuto(['count']);
    // The effect reports afresh; the value made while pinned never shows.
    expect(seen.reports?.get('count')).toBe(12);
  });

  it('keeps its function through a new set of the same paths', () => {
    const { seen, setAuto } = mount(() => 12);
    const first = seen.report;
    setAuto(['count']);
    expect(seen.report).toBe(first);
  });
});

describe('the epochs of a changing auto set', () => {
  it('keep only the set’s own paths, and give a path back in it a stretch it never had', () => {
    let epochs: Epochs = { auto: new Set(['a']), of: new Map(), next: 0 };
    const seen = new Map<string, number[]>();
    const step = (...paths: string[]) => {
      epochs = advanced(epochs, new Set(paths));
      expect([...epochs.of.keys()].every((p) => epochs.auto.has(p))).toBe(true);
      for (const p of paths) {
        const stamp = epochs.of.get(p) ?? 0;
        const was = seen.get(p) ?? [];
        if (was.at(-1) !== stamp) seen.set(p, [...was, stamp]);
      }
    };
    for (let i = 0; i < 50; i++) step('a', `col${i}`, `col${i + 1}`);
    step();
    step('a', 'col3');
    expect(epochs.of.size).toBeLessThanOrEqual(2);
    for (const stamps of seen.values()) expect(new Set(stamps).size).toBe(stamps.length);
  });
});
