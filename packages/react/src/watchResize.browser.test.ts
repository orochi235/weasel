import { expect, test } from 'vitest';
import { watchResize } from './watchResize';

// Chrome's ResizeObserver is the subject, so this runs in a real browser, under the suite's loop guard.

const frames = (n: number) =>
  new Promise<void>((done) => {
    const step = (left: number) => (left === 0 ? done() : requestAnimationFrame(() => step(left - 1)));
    step(n);
  });

test('an element in a template, which can never render, is not watched; one beside it in the page is', async () => {
  const live = document.createElement('div');
  live.style.cssText = 'width: 40px; height: 10px';
  const template = document.createElement('template');
  const inert = document.createElement('div');
  template.content.append(inert);
  document.body.append(live, template);
  const seen: Element[] = [];
  const stop = watchResize([live, inert], (entries) => seen.push(...entries.map((e) => e.target)));
  await frames(3);
  stop();
  live.remove();
  template.remove();
  expect(seen).toContain(live);
  expect(seen).not.toContain(inert);
});
