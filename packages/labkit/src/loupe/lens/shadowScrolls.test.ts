import { afterEach, expect, it, vi } from 'vitest';
import { watchShadowScrolls } from './shadowScrolls';

afterEach(() => document.body.replaceChildren());

/** A host with an open shadow root holding a scroller. */
function shadowHost() {
  const host = document.createElement('div');
  const scroller = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
  return { host, scroller };
}

const scroll = () => new Event('scroll');

it('hears a scroll inside an open shadow root under the body, which reaches no window listener', () => {
  const body = document.body.appendChild(document.createElement('div'));
  const { host, scroller } = shadowHost();
  body.append(host);
  const heard = vi.fn();
  const off = watchShadowScrolls(body, heard);
  scroller.dispatchEvent(scroll());
  expect(heard).toHaveBeenCalledTimes(1);
  off();
  scroller.dispatchEvent(scroll());
  expect(heard).toHaveBeenCalledTimes(1);
});

it('hears a shadow root added later, and one nested in another', async () => {
  const body = document.body.appendChild(document.createElement('div'));
  const heard = vi.fn();
  const off = watchShadowScrolls(body, heard);
  const outer = shadowHost();
  const inner = shadowHost();
  outer.scroller.append(inner.host);
  body.append(outer.host);
  await Promise.resolve();
  inner.scroller.dispatchEvent(scroll());
  expect(heard).toHaveBeenCalledTimes(1);
  off();
});
