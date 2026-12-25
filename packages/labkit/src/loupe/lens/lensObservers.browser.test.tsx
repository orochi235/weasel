import { type ReactNode, useEffect } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, test, vi } from 'vitest';
import type { LabContextValue } from '../../lab/LabContext';
import { LabContextProvider } from '../../lab/LabContextProvider';
import { useElementWatch } from '../../surface/useElementWatch';
import { useLensRemeasure } from './useLensRemeasure';

const frames = (n: number) =>
  new Promise<void>((done) => {
    const step = (left: number) => (left ? requestAnimationFrame(() => step(left - 1)) : done());
    step(n);
  });

let root: Root | null = null;
let page: HTMLElement | null = null;
afterEach(() => {
  root?.unmount();
  root = null;
  page?.remove();
  page = null;
});

/** A box near the top of the page with a box nested deep inside it, as a lab body holds a trial's pane. */
function layOut(): { shallow: HTMLElement; deep: HTMLElement } {
  page = document.body.appendChild(document.createElement('div'));
  const shallow = page.appendChild(document.createElement('div'));
  shallow.style.width = '300px';
  shallow.style.height = '200px';
  let deep = shallow;
  for (let i = 0; i < 16; i++) deep = deep.appendChild(document.createElement('div'));
  deep.style.height = '10px';
  return { shallow, deep };
}

/** Renders `node` from inside the first ResizeObserver delivery to `deep`, as windease renders a zone's panes from its
 *  own observer's callback, so `node`'s effects run inside that delivery. */
function renderInDelivery(deep: HTMLElement, node: ReactNode): Promise<void> {
  const host = page?.appendChild(document.createElement('div'));
  if (!host) throw new Error('layOut first');
  const mounted = createRoot(host);
  root = mounted;
  return new Promise((done) => {
    const ro = new ResizeObserver(() => {
      ro.disconnect();
      flushSync(() => mounted.render(node));
      done();
    });
    ro.observe(deep);
  });
}

// The lab's loupe is lazy, so it can commit inside any delivery, such as a trial pane's deep in the lab: an element it
// started observing above that pane was skipped, and Chrome raised a loop error. The browser project's setup fails any
// test that raises one.
test('useLensRemeasure mounted inside a deeper delivery watches the lab body without a loop error', async () => {
  const { shallow, deep } = layOut();
  const remeasure = vi.fn();
  const sources = [{ remeasure }];
  function Host() {
    useLensRemeasure(sources, shallow, () => {});
    return null;
  }
  await renderInDelivery(
    deep,
    <LabContextProvider value={{ trials: [], mode: 'dark' } as unknown as LabContextValue}>
      <Host />
    </LabContextProvider>,
  );
  await frames(3);
  remeasure.mockClear();
  shallow.style.width = '320px';
  await expect.poll(() => remeasure.mock.calls.length).toBeGreaterThan(0);
});

test('useElementWatch watching an element above a deeper delivery it mounts in raises no loop error', async () => {
  const { shallow, deep } = layOut();
  const onChange = vi.fn();
  function Host() {
    const { watch } = useElementWatch(onChange);
    useEffect(() => watch('layer', shallow), [watch]);
    return null;
  }
  await renderInDelivery(deep, <Host />);
  await frames(3);
  onChange.mockClear();
  shallow.style.width = '320px';
  await expect.poll(() => onChange.mock.calls.length).toBeGreaterThan(0);
});
