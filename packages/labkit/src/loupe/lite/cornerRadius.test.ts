import { afterEach, expect, it } from 'vitest';
import { hostCornerRadius } from './cornerRadius';

afterEach(() => document.body.replaceChildren());

const UNMIRRORED = { x: false, y: false };

/** A bubble `width` × `height`, border included, styled `css`. */
function bubble(css: string, width = 100, height = 60): HTMLElement {
  const el = document.body.appendChild(document.createElement('div'));
  el.setAttribute('style', css);
  Object.defineProperty(el, 'offsetWidth', { value: width });
  Object.defineProperty(el, 'offsetHeight', { value: height });
  return el;
}

it('is the drawn corner less its border, in host px on each axis', () => {
  const el = bubble(
    'border: 2px solid; border-top-left-radius: 10px; border-top-right-radius: 0px; border-bottom-left-radius: 0px; border-bottom-right-radius: 0px',
  );
  const at = { scale: { x: 2, y: 0.5 }, mirrored: UNMIRRORED };
  expect(hostCornerRadius(el, at, { x: -1, y: -1 })).toEqual({ x: 4, y: 16 });
  expect(hostCornerRadius(el, at, { x: 1, y: 1 })).toEqual({ x: 0, y: 0 });
});

it('reads the opposite corner on an axis the bubble runs backward from its host', () => {
  const el = bubble(
    'border-top-left-radius: 10px; border-top-right-radius: 0px; border-bottom-left-radius: 0px; border-bottom-right-radius: 0px',
  );
  const at = { scale: { x: 1, y: 1 }, mirrored: { x: true, y: false } };
  expect(hostCornerRadius(el, at, { x: 1, y: -1 })).toEqual({ x: 10, y: 10 });
});

it('takes a percentage of each side, and shrinks corners that would overlap', () => {
  const each = (r: string) =>
    ['top-left', 'top-right', 'bottom-left', 'bottom-right']
      .map((c) => `border-${c}-radius: ${r}`)
      .join('; ');
  const at = { scale: { x: 1, y: 1 }, mirrored: UNMIRRORED };
  expect(hostCornerRadius(bubble(each('10%')), at, { x: 1, y: 1 })).toEqual({ x: 10, y: 6 });
  expect(hostCornerRadius(bubble(each('60px')), at, { x: 1, y: 1 })).toEqual({ x: 30, y: 30 });
});
