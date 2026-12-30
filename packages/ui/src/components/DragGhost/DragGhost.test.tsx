import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ComponentType } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DragGhost } from './DragGhost';
import { FollowsThePointer } from './DragGhost.stories';

afterEach(() => { cleanup(); document.body.innerHTML = ''; vi.restoreAllMocks(); });

/** Draws every `position: fixed` box at client `origin` plus its `left`/`top` times `scale`, as a containing block with
 *  that corner and scale would; jsdom lays nothing out. */
function drawFixed(origin: { x: number; y: number }, scale: number): void {
  const real = Element.prototype.getBoundingClientRect;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const style = (this as HTMLElement).style;
    if (style?.position !== 'fixed') return real.call(this);
    return DOMRect.fromRect({ x: origin.x + parseFloat(style.left) * scale, y: origin.y + parseFloat(style.top) * scale });
  });
}


it("places the ghost in its host's own px when the host draws its fixed boxes at twice their size", () => {
  document.body.innerHTML = '<div id="host" data-wzl-theme="x"><i id="from"></i></div>';
  const host = document.getElementById('host')!;
  drawFixed({ x: 40, y: 20 }, 2);
  render(<DragGhost at={{ left: 100, top: 60, width: 80 }} from={document.getElementById('from')!}>row</DragGhost>);
  const ghost = host.querySelector<HTMLElement>('[aria-hidden="true"]')!;
  expect([ghost.style.left, ghost.style.top, ghost.style.width]).toEqual(['30px', '20px', '40px']);
});

it.each([['ltr', 'rtl'], ['rtl', 'ltr']])('keeps the source direction %s in a %s portal host', (direction, hostDirection) => {
  document.body.innerHTML = `<div data-wzl-theme="x" dir="${hostDirection}"><i id="from" style="direction: ${direction}"></i></div>`;
  render(<DragGhost at={{ left: 0, top: 0 }} from={document.getElementById('from')!}>row</DragGhost>);
  expect(document.querySelector('[data-wzl-theme] > [inert]')).toHaveAttribute('dir', direction);
});

it('keeps its padding inside the width it is given', () => {
  const css = readFileSync(resolve(__dirname, 'DragGhost.module.css'), 'utf8');
  expect(css).toMatch(/\.ghost \{[^}]*box-sizing: border-box;[^}]*padding: 1px;/);
});

it('makes what it holds inert, so a copied control takes no focus', () => {
  document.body.innerHTML = '<div data-wzl-theme="x"><i id="from"></i></div>';
  render(<DragGhost at={{ left: 0, top: 0 }} from={document.getElementById('from')!}><button type="button">Move</button></DragGhost>);
  expect(screen.getByRole('button', { name: 'Move', hidden: true }).closest('[inert]')).not.toBeNull();
});

it("starts the story chip's drag on a primary press only", () => {
  const Story = FollowsThePointer.render as unknown as ComponentType;
  render(<Story />);
  const chip = screen.getByText('Drag me');
  const ghost = () => document.querySelector('[aria-hidden="true"]');
  chip.setPointerCapture = () => {};
  chip.releasePointerCapture = () => {};
  const pointer = (type: string, x: number, buttons: number) => {
    const ev = new Event(type) as PointerEvent;
    Object.assign(ev, { clientX: x, clientY: x, pointerId: 1, buttons });
    act(() => { document.dispatchEvent(ev); });
  };
  const drag = (button: number) => {
    const buttons = button === 2 ? 2 : 1;
    fireEvent.pointerDown(chip, { button, buttons, clientX: 10, clientY: 10, pointerId: 1 });
    pointer('pointermove', 60, buttons);
  };
  drag(2);
  expect(ghost()).toBeNull();
  pointer('pointerup', 60, 0);
  drag(0);
  expect(ghost()).not.toBeNull();
  pointer('pointerup', 60, 0);
});
