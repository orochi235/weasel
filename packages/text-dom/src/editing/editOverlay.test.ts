import { expect, it } from 'vitest';
import { numericWeight, resolveTextStyle, scriptMetricsFor, type ResolvedTextStyle } from '@weasel-js/text';
import { openEditOverlay } from './editOverlay';
import { domToRuns, runsToDom } from '../domText/domRuns';

it('places the overlay in the style the edit holds now, not the one it opened with', () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const opening = resolveTextStyle({ fontSize: 16 });
  let held: ResolvedTextStyle = opening;
  const frame = {
    pose: () => ({ x: 0, y: 0, width: 200, height: 40, fontSize: 16 }),
    clip: () => null,
    style: () => held,
  };
  const opened = openEditOverlay(container, { text: 'abc', runs: undefined, style: opening }, frame, 0, 'all');
  expect(opened.overlay.style.letterSpacing).toBe('0px');
  held = resolveTextStyle({ fontSize: 16, letterSpacing: 3 });
  opened.place();
  expect(opened.overlay.style.letterSpacing).toBe('3px');
  opened.remove();
});

it('sizes a run\'s fontScale against the node\'s size, not the size a node-level script draws it at', () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const style = resolveTextStyle({ fontSize: 20, script: 'super' });
  const frame = { pose: () => ({ x: 0, y: 0, width: 200, height: 40, fontSize: 20 }), clip: () => null, style: () => style };
  const opened = openEditOverlay(container, { text: 'ab', runs: [{ text: 'a' }, { text: 'b', fontScale: 0.5 }], style }, frame, 0, 'end');
  expect(parseFloat(opened.overlay.style.fontSize)).toBeLessThan(20);
  expect(opened.overlay.style.getPropertyValue('--weasel-node-size')).toBe('20px');
  const run = opened.overlay.querySelectorAll<HTMLElement>('[data-run]')[1];
  expect(run.style.fontSize).toBe('calc(var(--weasel-node-size, 1em) * 0.5)');
  opened.remove();
});

it('raises a run\'s own script or shift from the node\'s baseline, not the line a node-level script raised', () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const style = resolveTextStyle({ fontSize: 20, script: 'super' });
  const frame = { pose: () => ({ x: 0, y: 0, width: 200, height: 40, fontSize: 20 }), clip: () => null, style: () => style };
  const runs = [{ text: 'a' }, { text: 'b', script: 'sub' as const }, { text: 'c', baselineShift: 0 }];
  const opened = openEditOverlay(container, { text: 'abc', runs, style }, frame, 0, 'end');
  const rise = scriptMetricsFor(style.fontFamily, numericWeight(style.fontWeight), style.fontStyle).super.shift * 20;
  expect(opened.overlay.style.getPropertyValue('--weasel-node-rise')).toBe(`${rise}px`);
  const [, sub, flat] = opened.overlay.querySelectorAll<HTMLElement>('[data-run]');
  expect(sub.style.verticalAlign).toMatch(/ - var\(--weasel-node-rise, 0px\)\)$/);
  expect(flat.style.verticalAlign).toBe('calc(0em - var(--weasel-node-rise, 0px))');
  opened.remove();
});

it('removes the editor and its selection stylesheet when opening placement throws', () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const styles = [...document.head.children];
  const style = resolveTextStyle({});
  const frame = {
    pose: () => { throw new Error('missing node'); },
    clip: () => null,
    style: () => style,
  };
  expect(() => openEditOverlay(container, { text: 'abc', runs: undefined, style }, frame, 0, 'all')).toThrow('missing node');
  expect(container.childElementCount).toBe(0);
  expect([...document.head.children]).toEqual(styles);
  container.remove();
});


it('keeps the trailing caret holder separate from a carriage return when moving the overlay', () => {
  const container = document.createElement('div');
  const style = resolveTextStyle({});
  const frame = { pose: () => null, clip: () => null, style: () => style };
  const node = { text: 'a\r', runs: [{ text: 'a\r' }], style };
  const first = openEditOverlay(container, node, frame, 0, 'end');
  first.draft.holder.wrote(first.overlay, 2);
  const content = document.createDocumentFragment();
  content.append(...first.overlay.childNodes);
  first.remove();
  const carried = { content, draft: first.draft, hadFocus: false };
  const moved = openEditOverlay(container, { ...node, carried }, frame, 0, 'end');
  runsToDom(domToRuns(moved.overlay), moved.overlay);
  expect(moved.overlay.querySelector('[data-break]')?.textContent).toBe('\n');
  moved.remove();
});
