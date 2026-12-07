/**
 * The trial's wheel slot: a wheel handed to the camera from outside reaches it once, and a camera stays to take it
 * while one is mounted.
 */

import { act, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CameraWheelContext, type CameraWheelSlot } from './CameraWheelContext';
import { Stage } from './Stage';

describe('the camera wheel slot', () => {
  it('hands the camera a copy that does not bubble past it', () => {
    const slot: CameraWheelSlot = { current: null };
    const { container } = render(
      <CameraWheelContext.Provider value={slot}>
        <div className="wrapper">
          <Stage
            size={{ width: 100, height: 100 }}
            view={{ zoom: 1, pan: { x: 0, y: 0 } }}
            onViewChange={() => {}}
            gestures={{ wheel: false }}
          />
          <div className="box" />
        </div>
      </CameraWheelContext.Provider>,
    );
    const wrapper = container.querySelector('.wrapper') as HTMLElement;
    const box = container.querySelector('.box') as HTMLElement;
    box.addEventListener('wheel', (e) => slot.current?.(e));
    let heard = 0;
    wrapper.addEventListener('wheel', () => heard++);
    act(() => {
      box.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -100 }));
    });
    expect(heard).toBe(1);
  });
});
