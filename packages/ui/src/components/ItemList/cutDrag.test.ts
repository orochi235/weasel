import { expect, it } from 'vitest';
import { REORDER_SKIP } from '../../useReorderDragList';
import { CUT_SLOT_ATTR, slotOf } from './cutDrag';

const bar = (list: Element, slot: string): Element => {
  const holder = list.appendChild(document.createElement('div'));
  holder.setAttribute(REORDER_SKIP, '');
  const el = holder.appendChild(document.createElement('div'));
  el.setAttribute(CUT_SLOT_ATTR, slot);
  return el;
};

it('names the bar a press landed in, from the element pressed', () => {
  const list = document.createElement('div');
  const grip = bar(list, '2').appendChild(document.createElement('span'));
  expect(slotOf(list, grip)).toBe(2);
  expect(slotOf(list, list.appendChild(document.createElement('div')))).toBeNull();
});

it('leaves a bar of a list nested inside the surface to that list', () => {
  const outer = document.createElement('div');
  const inner = outer.appendChild(document.createElement('div')).appendChild(document.createElement('div'));
  const pressed = bar(inner, '0');
  expect(slotOf(outer, pressed)).toBeNull();
  expect(slotOf(inner, pressed)).toBe(0);
});
