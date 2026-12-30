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
  return view.getByTestId('host').querySelector<HTMLElement>('[inert][aria-hidden]')!;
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
  expect(ghost.closest<HTMLElement>('[data-wzl-portal-host]')!.offsetHeight).toBe(60);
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

it('preserves canvas pixels and excludes copied controls from the surrounding form', () => {
  const view = render(<form><div data-wzl-portal-host="" data-testid="host"><Row /></div></form>);
  const source = view.getByTestId('row');
  const canvas = source.appendChild(document.createElement('canvas'));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ff0000';
  ctx.fillRect(0, 0, 1, 1);
  const input = source.appendChild(document.createElement('input'));
  input.required = true;
  const form = source.closest('form')!;
  fireEvent.pointerDown(source, { ...pointer, buttons: 1, clientX: 5, clientY: 5 });
  move(120, 90);
  const ghost = view.getByTestId('host').querySelector('[inert][aria-hidden]')!;
  expect(ghost.querySelector('canvas')!.getContext('2d')!.getImageData(0, 0, 1, 1).data[0]).toBe(255);
  expect(ghost.querySelector('input')!.form).toBeNull();
  input.value = 'ready';
  expect(form.checkValidity()).toBe(true);
});

it('keeps the default ghost at the source’s measured size despite cloned constraints', () => {
  const ghost = drag({}, { style: { maxWidth: 100, maxHeight: 60, scale: '1.5' } });
  expect(ghost.offsetWidth).toBe(150);
  expect(ghost.offsetHeight).toBe(90);
});


it('lifts a ghost above a clipping host while keeping its original mount', () => {
  const ghost = drag({ transform: 'translate(30px, 20px)', overflow: 'hidden', height: 30 });
  const frame = ghost.closest<HTMLElement>('[popover]')!;
  expect(frame.matches(':popover-open')).toBe(true);
  frame.parentElement!.removeAttribute('data-wzl-portal-host');
  move(140, 110);
  expectCentered(ghost, 140, 110);
  expect(ghost.closest('[popover]')).toBe(frame);
});

it('draws the ghost above its modal dialog', () => {
  const view = render(<dialog><div data-wzl-portal-host=""><Row /></div></dialog>);
  const source = view.getByTestId('row');
  const dialog = source.closest('dialog')!;
  dialog.showModal();
  try {
    fireEvent.pointerDown(source, { ...pointer, buttons: 1, clientX: 5, clientY: 5 });
    move(120, 90);
    const ghost = dialog.querySelector<HTMLElement>('[inert][aria-hidden]')!;
    expect(ghost.closest(':popover-open')).not.toBeNull();
    expectCentered(ghost, 120, 90);
  } finally {
    dialog.close();
  }
});
