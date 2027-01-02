import { afterEach, describe, expect, it } from 'vitest';
import { isContainingBlock } from './containingBlock';

afterEach(() => {
  document.body.replaceChildren();
  for (const el of [document.documentElement, document.body]) el.removeAttribute('style');
});

/** Whether a `position`ed child put in `el` at 0, 0 lands anywhere but the viewport's corner, which `el` is far from. */
function holds(el: Element, position: string): boolean {
  const child = el.appendChild(document.createElement('div'));
  child.style.cssText = `position: ${position}; left: 0; top: 0; width: 1px; height: 1px`;
  const { left, top } = child.getBoundingClientRect();
  child.remove();
  return Math.hypot(left, top) > 30;
}

const answers = (el: Element) => ({ fixed: isContainingBlock(el, 'fixed'), absolute: isContainingBlock(el, 'absolute') });
const measured = (el: Element) => ({ fixed: holds(el, 'fixed'), absolute: holds(el, 'absolute') });

const STYLES = [
  'color: red', 'position: relative', 'transform: translateX(1px)', 'translate: 1px', 'rotate: 1deg', 'scale: 1.01',
  'perspective: 100px', 'filter: blur(1px)', 'backdrop-filter: blur(1px)', 'offset-path: path("M 0 0 L 10 10")',
  'transform-style: preserve-3d', 'contain: paint', 'contain: layout', 'contain: strict', 'contain: content',
  'contain: size', 'contain: style', 'container-type: inline-size', 'container-type: size', 'content-visibility: auto',
  'content-visibility: hidden', 'opacity: 0.5', 'clip-path: inset(0)', 'isolation: isolate',
  ...[
    'transform', '-webkit-transform', 'translate', 'rotate', 'scale', 'perspective', 'filter', 'backdrop-filter',
    'offset-path', 'transform-style', 'contain', 'container-type', 'content-visibility', 'position', 'opacity',
  ].map((name) => `will-change: ${name}`),
];

const DISPLAYS = ['block', 'inline', 'inline-block', 'flex', 'table-cell', 'table-row', 'table-row-group', 'ruby', 'contents', 'none'];

describe('isContainingBlock, against where the browser puts the box', () => {
  it.each(DISPLAYS)('agrees for each property on a box with display: %s', (display) => {
    const host = document.body.appendChild(document.createElement('div'));
    host.style.cssText = 'padding: 60px';
    const [said, seen] = [answers, measured].map((ask) => STYLES.map((css) => {
      const el = host.appendChild(document.createElement('span'));
      el.style.cssText = `${css}; display: ${display}`;
      el.textContent = 'x';
      const answer = ask(el);
      el.remove();
      return [css, answer];
    }));
    expect(said).toEqual(seen);
  });

  it.each(['inline', 'inline-block', 'block'])('agrees for an in-flow percentage width inside %s', (display) => {
    const host = document.body.appendChild(document.createElement('div'));
    host.style.width = '200px';
    const el = host.appendChild(document.createElement('span'));
    el.style.cssText = `display: ${display}; width: 100px`;
    const child = el.appendChild(document.createElement('span'));
    child.style.cssText = 'display: inline-block; width: 50%; height: 1px';
    expect(isContainingBlock(el, 'static')).toBe(child.getBoundingClientRect().width === 50);
  });

  it.each(['html', 'body'])('agrees for each property on the %s element', (name) => {
    const el = document.querySelector(name) as HTMLElement;
    const [said, seen] = [answers, measured].map((ask) => STYLES.map((css) => {
      el.style.cssText = `${css}; margin: 60px`;
      return [css, ask(el)];
    }));
    expect(said).toEqual(seen);
  });

  it('agrees for a foreignObject, which holds both whatever its style', () => {
    const svg = document.body.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
    svg.style.cssText = 'margin: 60px';
    const el = svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'foreignObject'));
    el.setAttribute('width', '50');
    el.setAttribute('height', '50');
    expect(measured(el)).toEqual({ fixed: true, absolute: true });
    expect(answers(el)).toEqual(measured(el));
  });
});
