/** A trace follower against the page's own handler over real rings. */
import { describe, expect, it } from 'vitest';
import { createTraceRing } from '@weasel-js/routing';
import type { DevtoolsClient } from './client';
import { traceSlice } from './page/handlers';
import type { DevtoolsRoot } from './page/root';
import { followTrace } from './trace';

function page() {
  const trace = Object.assign(createTraceRing<string>(10, true), { live: () => null });
  const coords = createTraceRing<string>(10, true);
  const root = { source: { trace, coords } } as unknown as DevtoolsRoot;
  const client = {
    request: async (_root: string, m: { cursor: number; coordCursor?: number }) => traceSlice(root, m.cursor, m.coordCursor),
  } as unknown as DevtoolsClient;
  return { trace, coords, client };
}

describe('followTrace', () => {
  it('tells where both rings stand without reading a record or moving its cursor', async () => {
    const p = page();
    for (const e of ['a', 'b', 'c']) p.trace.push(e);
    p.coords.push('x');
    const follower = followTrace(p.client, 'r');
    expect(await follower.tail()).toEqual({ cursor: 3, coordCursor: 1 });
    expect((await follower.read()).entries).toEqual(['a', 'b', 'c']);
  });
});
