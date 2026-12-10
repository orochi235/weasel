import { act, render } from '@testing-library/react';
import { Suspense, startTransition, use, useState } from 'react';
import { expect, it } from 'vitest';
import { type AutoReports, useAutoReports } from './autoReports';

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
