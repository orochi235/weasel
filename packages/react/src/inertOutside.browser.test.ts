import { afterEach, expect, it } from 'vitest';
import { inertOutside } from './inertOutside';

let undo: (() => void) | undefined;
afterEach(() => {
  undo?.();
  undo = undefined;
  document.body.replaceChildren();
});

const div = (parent: ParentNode) => parent.appendChild(document.createElement('div'));
const slot = (parent: ParentNode, name: string) => {
  const node = parent.appendChild(document.createElement('slot'));
  node.name = name;
  return node;
};

it('leaves slotted content outside the scope or inside a kept branch live', () => {
  const host = div(document.body);
  const shadow = host.attachShadow({ mode: 'open' });
  const scope = div(shadow);
  const dialog = div(scope);
  slot(dialog, 'inside');
  slot(scope, 'second');
  slot(div(shadow), 'outside');
  const projected = (name: string) => {
    const node = div(host);
    node.slot = name;
    return node;
  };
  const inside = projected('inside');
  const second = projected('second');
  const outside = projected('outside');
  const page = div(scope);
  undo = inertOutside([dialog, second], scope);
  expect([inside.inert, second.inert, outside.inert, page.inert]).toEqual([false, false, false, true]);
});

it('follows assignment changes without child list mutations', async () => {
  const host = div(document.body);
  const shadow = host.attachShadow({ mode: 'open', slotAssignment: 'manual' });
  const first = div(shadow);
  const second = div(shadow);
  const from = slot(first, 'from');
  const to = slot(second, 'to');
  const dialog = div(host);
  from.assign(dialog);
  undo = inertOutside([dialog]);
  expect(second.inert).toBe(true);
  to.assign(dialog);
  await expect.poll(() => [first.inert, second.inert]).toEqual([true, false]);
});

it('hears a slot renamed inside an inert branch', async () => {
  const host = div(document.body);
  const shadow = host.attachShadow({ mode: 'open' });
  const first = div(shadow);
  const second = div(shadow);
  const to = slot(first, 'other');
  slot(second, 'dialog');
  const dialog = div(host);
  dialog.slot = 'dialog';
  undo = inertOutside([dialog]);
  expect(first.inert).toBe(true);
  to.name = 'dialog';
  await expect.poll(() => [first.inert, second.inert]).toEqual([false, true]);
});

it('holds the page again when a detached modal returns through another shadow root', async () => {
  const page = div(document.body);
  const from = div(document.body).attachShadow({ mode: 'open' });
  const to = div(document.body).attachShadow({ mode: 'open' });
  const dialog = div(from);
  undo = inertOutside([dialog]);
  dialog.remove();
  await expect.poll(() => page.inert).toBe(false);
  to.append(dialog);
  await expect.poll(() => page.inert, { timeout: 2500 }).toBe(true);
});
