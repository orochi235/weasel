import { render } from '@testing-library/react';
import { act, createRef, useState } from 'react';
import { expect, it } from 'vitest';
import { useElementTracking } from './useElementTracking';

const ref = createRef<HTMLDivElement>();
let calls: boolean[] = [];
let swapChild!: () => void;

function Child() {
  const [id, setId] = useState(0);
  swapChild = () => setId((n) => n + 1);
  return <div key={id} ref={ref} />;
}

function Owner({ id, onCommit }: { id: number; onCommit?: () => void }) {
  useElementTracking(ref, (changed) => calls.push(changed));
  return <section ref={() => onCommit?.()} key={id}><Child /></section>;
}

/** What `run` made the hook report. */
const during = async (run: () => void): Promise<boolean[]> => {
  calls = [];
  await act(async () => run());
  return calls;
};

it('reports each commit once, saying whether the element or its roots changed', async () => {
  let view!: ReturnType<typeof render>;
  expect(await during(() => { view = render(<Owner id={0} />); })).toEqual([true]);
  expect(await during(() => view.rerender(<Owner id={0} />))).toEqual([false]);
  expect(await during(() => view.rerender(<Owner id={1} />))).toEqual([true]);
  expect(await during(() => swapChild())).toEqual([true]);
  const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  const move = () => { root.append(view.container); };
  expect(await during(() => view.rerender(<Owner id={1} onCommit={move} />))).toEqual([true]);
  view.unmount();
  root.host.remove();
});
