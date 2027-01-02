import { afterEach, describe, expect, it } from 'vitest';
import { sweepAcross } from './sweep';

afterEach(() => {
  delete (document as { elementFromPoint?: unknown }).elementFromPoint;
  document.body.innerHTML = '';
});

describe('sweepAcross', () => {
  it('presses and moves a primary mouse with its button down, changing no button on a move, and releases it', () => {
    const items = [0, 1].map((i) => {
      const el = document.body.appendChild(document.createElement('div'));
      el.getBoundingClientRect = () => new DOMRect(i * 20, 0, 20, 20);
      return el;
    });
    // jsdom lays nothing out, so the hit test answers from the boxes given above.
    document.elementFromPoint = (x: number) => items[Math.floor(x / 20)] ?? null;
    const seen: [string, number, number, boolean][] = [];
    for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
      document.body.addEventListener(type, (e) => seen.push([e.type, (e as PointerEvent).button, (e as PointerEvent).buttons, (e as PointerEvent).isPrimary]));
    }
    sweepAcross(items);
    expect(seen).toEqual([
      ['pointerdown', 0, 1, true],
      ['pointermove', -1, 1, true],
      ['pointerup', 0, 0, true],
    ]);
  });

  it('measures each item as the pointer reaches it, after the press moved it', () => {
    const items = [0, 1].map(() => document.body.appendChild(document.createElement('div')));
    let left = 20;
    items[0]!.getBoundingClientRect = () => new DOMRect(0, 0, 20, 20);
    items[1]!.getBoundingClientRect = () => new DOMRect(left, 0, 20, 20);
    items[0]!.addEventListener('pointerdown', () => {
      left = 60;
    });
    document.elementFromPoint = (x: number) => (x < 20 ? items[0]! : x >= left && x < left + 20 ? items[1]! : null);
    const hit: [string, Element][] = [];
    for (const type of ['pointermove', 'pointerup']) document.body.addEventListener(type, (e) => hit.push([e.type, e.target as Element]));
    sweepAcross(items);
    expect(hit).toEqual([
      ['pointermove', items[1]],
      ['pointerup', items[1]],
    ]);
  });

  it('releases where the pointer last reached when a move finds nothing drawn', () => {
    const items = [0, 1].map((i) => {
      const el = document.body.appendChild(document.createElement('div'));
      el.getBoundingClientRect = () => new DOMRect(i * 100, 0, 20, 20);
      return el;
    });
    document.elementFromPoint = (x: number) => (x < 20 ? items[0]! : null);
    const seen: [string, Element][] = [];
    for (const type of ['pointerdown', 'pointerup']) document.body.addEventListener(type, (e) => seen.push([e.type, e.target as Element]));
    expect(() => sweepAcross(items)).toThrow(/nothing is drawn/);
    expect(seen).toEqual([
      ['pointerdown', items[0]],
      ['pointerup', items[0]],
    ]);
  });
});

it('releases on the document when the last move removes the hit target', () => {
  const el = document.body.appendChild(document.createElement('div'));
  document.elementFromPoint = () => el.isConnected ? el : null;
  el.addEventListener('pointermove', () => el.remove());
  const released: number[] = [];
  document.addEventListener('pointerup', (event) => released.push(event.buttons), { once: true });
  sweepAcross([el, el]);
  expect(released).toEqual([0]);
});
