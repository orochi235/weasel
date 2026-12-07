import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { LAB_BODY_CLASS } from '../../lab/labBody';
import { useLabBody } from './useLabBody';

afterEach(() => document.body.replaceChildren());

/** A lab body holding a marker and a control, with `useLabBody` attached to it. */
function setup() {
  const body = document.body.appendChild(document.createElement('div'));
  body.className = LAB_BODY_CLASS;
  const marker = body.appendChild(document.createElement('span'));
  const control = body.appendChild(document.createElement('div'));
  const { result } = renderHook(() => useLabBody());
  act(() => result.current.attachMarker(marker));
  return { body, control, pointer: result.current.pointer };
}

const move = (x: number, y: number) =>
  new MouseEvent('pointermove', { bubbles: true, clientX: x, clientY: y });

it('records a move a trial control stops from bubbling', () => {
  const { control, pointer } = setup();
  control.addEventListener('pointermove', (e) => e.stopPropagation());
  control.dispatchEvent(move(30, 40));
  expect(pointer.current).toEqual({ x: 30, y: 40 });
});
