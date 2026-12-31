import { expect, it } from 'vitest';
import type { InputEvent } from '../routes/matcher';
import { immediateParams, immediateRunParams, previewParams } from './inputFacts';

it('gives a contextmenu its client point and body kind', () => {
  const p = immediateParams({
    kind: 'contextmenu', x: 1, y: 2, clientX: 30, clientY: 40,
    bodyTarget: 'selected-body', bodyKind: 'text',
    shiftKey: false, altKey: false, metaKey: false, ctrlKey: false,
  } as never, undefined);
  expect(p).toMatchObject({ world: { x: 1, y: 2 }, clientX: 30, clientY: 40, bodyTarget: 'selected-body', bodyKind: 'text' });
});

it.each(['click', 'doubleclick', 'pointerdown', 'longpress', 'hover'] as const)('gives a %s its client point and what it landed on', (kind) => {
  const p = immediateParams({
    kind, x: 1, y: 2, clientX: 30, clientY: 40,
    bodyTarget: 'selected-body', bodyKind: 'text',
    shiftKey: false, altKey: false, metaKey: false, ctrlKey: false,
  } as never, undefined);
  expect(p).toMatchObject({ world: { x: 1, y: 2 }, clientX: 30, clientY: 40, bodyTarget: 'selected-body', bodyKind: 'text' });
});

it.each(['wheel', 'pinch'] as const)('gives a %s the body it landed on', (kind) => {
  const p = immediateParams({
    kind, x: 1, y: 2, clientX: 30, clientY: 40, deltaX: 0, deltaY: 1, scale: 1, rotation: 0,
    bodyTarget: 'selected-body', bodyKind: 'text',
    shiftKey: false, altKey: false, metaKey: false, ctrlKey: false,
  } as never, undefined);
  expect(p).toMatchObject({ bodyTarget: 'selected-body', bodyKind: 'text' });
});

it("gives a wheel the unit its source counted in, and nothing where the source didn't say", () => {
  const wheel = (deltaMode?: number) => immediateParams({
    kind: 'wheel', x: 1, y: 2, clientX: 30, clientY: 40, deltaX: 0, deltaY: 96, deltaMode,
    shiftKey: false, altKey: false, metaKey: false, ctrlKey: false,
  } as never, undefined);
  expect(wheel(1)).toMatchObject({ deltaY: 96, deltaMode: 1 });
  expect(wheel()).not.toHaveProperty('deltaMode');
});

it('gives a drop its world and client points', () => {
  const p = immediateParams({
    kind: 'drop', items: [], x: 1, y: 2, clientX: 30, clientY: 40,
    shiftKey: false, altKey: false, metaKey: false, ctrlKey: false,
  } as never, undefined);
  expect(p).toMatchObject({ world: { x: 1, y: 2 }, clientX: 30, clientY: 40, via: 'drop' });
});

it('marks a key autorepeat, and only an autorepeat, as a repeat', () => {
  const key = (repeat: boolean) => immediateParams({
    kind: 'key', key: 'F9', repeat, shiftKey: false, altKey: false, metaKey: false, ctrlKey: false,
  } as never, undefined);
  expect(key(true).repeat).toBe(true);
  expect(key(false)).not.toHaveProperty('repeat');
});

it("keeps the binding's own viewId and roles over the dispatcher's", () => {
  const action = { id: 'a', label: 'a', modifierRoles: { fine: { label: 'fine', keys: ['shift'] } }, invoker: { timing: 'immediate', run: () => {} } };
  const p = immediateRunParams({
    kind: 'click', x: 1, y: 2, clientX: 30, clientY: 40,
    shiftKey: true, altKey: false, metaKey: false, ctrlKey: false,
  } as never, { viewId: 'minimap', roles: { fine: false } }, { action: action as never, binding: { spec: { kind: 'click' }, actionId: 'a' } as never, viewId: 'main', apple: false });
  expect(p).toMatchObject({ viewId: 'minimap', roles: { fine: false } });
});

it('gives the routed view and the held roles beneath a binding that names neither', () => {
  const action = { id: 'a', label: 'a', modifierRoles: { fine: { label: 'fine', keys: ['shift'] } }, invoker: { timing: 'immediate', run: () => {} } };
  const p = immediateRunParams({
    kind: 'click', x: 1, y: 2, clientX: 30, clientY: 40,
    shiftKey: true, altKey: false, metaKey: false, ctrlKey: false,
  } as never, { step: 2 }, { action: action as never, binding: { spec: { kind: 'click' }, actionId: 'a' } as never, viewId: 'main', apple: false });
  expect(p).toMatchObject({ viewId: 'main', roles: { fine: true }, step: 2 });
});

it.each(['click', 'doubleclick'] as const)('gives a %s the point its press landed on', (kind) => {
  const p = immediateParams({
    kind, x: 3, y: 4, pressX: 1, pressY: 2,
    shiftKey: false, altKey: false, metaKey: false, ctrlKey: false,
  } as never, undefined);
  expect(p).toMatchObject({ world: { x: 3, y: 4 }, press: { x: 1, y: 2 } });
});

it('previews a drop with its pending items, and runs one with only those that were read', () => {
  const read = { kind: 'string' as const, mime: 'text/plain', text: 'x' };
  const pending = { pending: 'file' as const, mime: 'image/png' };
  const drop: InputEvent = { kind: 'drop', items: [pending, read], shiftKey: false, altKey: false, metaKey: false, ctrlKey: false };
  const on = {
    action: { id: 'take', label: 'Take' }, binding: { spec: { kind: 'drop' as const }, actionId: 'take' }, viewId: null, apple: false,
  };
  expect(previewParams(drop, undefined, on).items).toEqual([pending, read]);
  expect(immediateRunParams(drop, undefined, on).items).toEqual([read]);
});
