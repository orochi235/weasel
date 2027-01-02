import { fireEvent } from '@testing-library/react';
import type { DragPoint, EditSubject } from './describeEditProtocol.fixtures';

export function pointerOf(drag: NonNullable<EditSubject<unknown>['drag']>) {
  const { target, from, to, past, second, native } = drag;
  const pointerId = 1;
  let pressed: Element | null = null;
  let down = false;
  const drive = (at: DragPoint, still: boolean): void => {
    if (down) native?.input(at);
    down &&= still;
  };
  // A control can stop drawing what was pressed; the pointer's later events are the document's either way.
  const on = (): Element => (pressed?.isConnected ? pressed : document.body);
  return {
    from, to, past,
    press: (at = from) => { pressed = target(); down = true; fireEvent.pointerDown(pressed, { ...at, pointerId, button: 0, buttons: 1 }); },
    move: (at: DragPoint, buttons = 1) => { drive(at, buttons !== 0); fireEvent.pointerMove(on(), { ...at, pointerId, buttons }); },
    release: (at: DragPoint) => {
      drive(at, false);
      fireEvent.pointerUp(on(), { ...at, pointerId, button: 0, buttons: 0 });
      native?.change();
    },
    afterEnd: () => {
      down = false;
      fireEvent.pointerMove(on(), { ...to, pointerId, button: -1, buttons: 1 });
      fireEvent.pointerUp(on(), { ...to, pointerId, button: 0, buttons: 0 });
    },
    lose: () => { down = false; fireEvent.pointerCancel(on(), { ...to, pointerId }); },
    escape: () => fireEvent.keyDown(on(), { key: 'Escape' }),
    blur: () => fireEvent.blur(window),
    secondFinger: () => {
      const other = (second ?? target)();
      fireEvent.pointerDown(other, { ...from, pointerId: 2, button: 0, buttons: 1 });
      fireEvent.pointerMove(other, { ...past, pointerId: 2, buttons: 1 });
      fireEvent.pointerUp(other, { ...past, pointerId: 2, button: 0, buttons: 0 });
    },
  };
}
