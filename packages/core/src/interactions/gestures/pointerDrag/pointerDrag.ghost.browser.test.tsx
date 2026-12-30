import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { CSSProperties } from 'react';
import { useDragHandle } from './pointerDrag';

const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 };

afterEach(() => {
  fireEvent.pointerCancel(document, pointer);
  cleanup();
  window.scrollTo(0, 0);
});

function Row({ ghost, style }: { ghost?: () => HTMLElement; style?: CSSProperties }) {
  const handle = useDragHandle(() => ({ kind: 'row', ids: ['a'] }), { createGhost: ghost });
  return (
    <div {...handle} data-testid="row" style={{ ...handle.style, width: 100, height: 60, ...style }}>
      Label <button type="button">Remove</button>
    </div>
  );
}

function move(x: number, y: number): void {
  fireEvent.pointerMove(document, { ...pointer, buttons: 1, clientX: x, clientY: y });
}

/** Render a row in a portal host styled `host`, and drag it to (120, 90). Returns the ghost. */
function drag(host: CSSProperties, row: Parameters<typeof Row>[0] = {}): HTMLElement {
  const view = render(
    <div style={{ height: 3000 }}>
      <div data-testid="host" data-wzl-portal-host="" style={host}><Row {...row} /></div>
    </div>,
  );
  fireEvent.pointerDown(view.getByTestId('row'), { ...pointer, buttons: 1, clientX: 5, clientY: 5 });
  move(120, 90);
  return view.getByTestId('host').lastElementChild as HTMLElement;
}

function expectCentered(ghost: HTMLElement, x: number, y: number): void {
  const r = ghost.getBoundingClientRect();
  expect(r.left + r.width / 2).toBeCloseTo(x, 0);
  expect(r.top + r.height / 2).toBeCloseTo(y, 0);
}

const plainDiv = () => {
  const ghost = document.createElement('div');
  ghost.textContent = 'ghost';
  return ghost;
};

it('keeps the ghost on the pointer when the page scrolls under a transformed host', () => {
  const ghost = drag({ transform: 'translate(30px, 20px)' });
  expectCentered(ghost, 120, 90);
  window.scrollBy({ top: 200, behavior: 'instant' });
  move(130, 100);
  expectCentered(ghost, 130, 100);
});

it('puts a plain div from createGhost on the pointer, out of the host’s flow', () => {
  const ghost = drag({ transform: 'translate(30px, 20px)', width: 300 }, { ghost: plainDiv });
  expectCentered(ghost, 120, 90);
  expect(ghost.parentElement!.offsetHeight).toBe(60);
});

it('gives the ghost no focusable control', () => {
  const ghost = drag({});
  const button = ghost.querySelector('button')!;
  button.focus();
  expect(document.activeElement).not.toBe(button);
});

it.each<[string, CSSProperties, CSSProperties, number, number]>([
  ['a host turned 45 degrees', { transform: 'rotate(45deg)', width: 300 }, {}, 100, 60],
  ['a host turned 90 degrees', { transform: 'rotate(90deg)', width: 300 }, {}, 100, 60],
  ['a zoomed host', { zoom: 2 }, {}, 100, 60],
  ['a zoomed host turned 45 degrees', { zoom: 2, transform: 'rotate(45deg)', width: 300 }, {}, 100, 60],
  ['a scaled source', {}, { scale: '0.5' }, 50, 30],
  ['a turned source', {}, { rotate: '30deg' }, 100, 60],
  ['a zoomed source', {}, { zoom: 2 }, 200, 120],
])('sizes the default ghost to the source’s own box: %s', (_, host, style, width, height) => {
  const ghost = drag(host, { style });
  expect(parseFloat(ghost.style.width)).toBeCloseTo(width, 1);
  expect(parseFloat(ghost.style.height)).toBeCloseTo(height, 1);
  expectCentered(ghost, 120, 90);
});

it('centers a custom ghost with its own transform origin and translation', () => {
  const ghost = drag({}, { ghost: () => {
    const el = plainDiv();
    Object.assign(el.style, {
      width: '100px', height: '100px', transformOrigin: 'left top', translate: '20px 10px',
    });
    return el;
  } });
  expectCentered(ghost, 120, 90);
});
