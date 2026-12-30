import { expect, it } from 'vitest';
import { createPointerStore } from '@weasel-js/routing/react';
import { arbiterOf } from './pointerArbiter';

it('publishes only the inner camera when a closed shadow root hides its surface', () => {
  const host = document.body.appendChild(document.createElement('div'));
  host.style.cssText = 'position:fixed; left:20px; top:20px; width:100px; height:100px';
  const root = host.attachShadow({ mode: 'closed' });
  const inner = root.appendChild(document.createElement('div'));
  inner.style.cssText = 'width:100%; height:100%';
  const store = createPointerStore();
  const arbiter = arbiterOf(store);
  const stopOuter = arbiter.add(host, () => ({ world: { x: 20, y: 20 }, viewId: 'outer' }));
  const stopInner = arbiter.add(inner, () => ({ world: { x: 10, y: 10 }, viewId: 'inner' }));
  const seen: Array<string | null | undefined> = [];
  const off = store.subscribe(() => { seen.push(store.get()?.viewId); });
  try {
    inner.dispatchEvent(new PointerEvent('pointermove', {
      bubbles: true, composed: true, clientX: 50, clientY: 50, pointerId: 1,
    }));
    expect(seen).toEqual(['inner']);
  } finally {
    off();
    stopInner();
    stopOuter();
    host.remove();
  }
});
