/**
 * The trial's wheel slot: a wheel handed to the camera from outside reaches it once, and a camera stays to take it
 * while one is mounted.
 */

import { act, render } from '@testing-library/react';
import { type ActionsRegistry, WeaselProvider } from '@weasel-js/core';
import { useRef, useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { ViewTransform2D } from '../instrument/types';
import { CameraWheelContext, type CameraWheelSlot } from './CameraWheelContext';
import { HostActions } from './HostActions';
import { Stage } from './Stage';

const NO_ACTIONS: never[] = [];

describe('the camera wheel slot', () => {
  it('hands the camera a copy that does not bubble past it', () => {
    const slot: CameraWheelSlot = { current: null };
    const { container } = render(
      <CameraWheelContext.Provider value={slot}>
        <div className="lk-test-wrapper">
          <Stage
            size={{ width: 100, height: 100 }}
            view={{ zoom: 1, pan: { x: 0, y: 0 } }}
            onViewChange={() => {}}
            gestures={{ wheel: false }}
          />
          <div className="lk-test-box" />
        </div>
      </CameraWheelContext.Provider>,
    );
    const wrapper = container.querySelector('.lk-test-wrapper') as HTMLElement;
    const box = container.querySelector('.lk-test-box') as HTMLElement;
    box.addEventListener('wheel', (e) => slot.current?.(e));
    let heard = 0;
    wrapper.addEventListener('wheel', () => heard++);
    act(() => {
      box.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -100 }));
    });
    expect(heard).toBe(1);
  });

  it('falls back to a camera still mounted when the one holding it unmounts', () => {
    const slot: CameraWheelSlot = { current: null };
    const seen: string[] = [];
    let drop: () => void = () => {};
    let elsewhere: () => void = () => {};
    function Host() {
      const [a, setA] = useState(true);
      const [other, setOther] = useState(false);
      drop = () => setA(false);
      elsewhere = () => setOther(true);
      const pane = useRef<HTMLDivElement | null>(null);
      const camera = (id: string) => (
        <Stage
          size={{ width: 100, height: 100 }}
          view={{ zoom: 1, pan: { x: 0, y: 0 } }}
          onViewChange={(_v: ViewTransform2D) => seen.push(id)}
        />
      );
      return (
        <CameraWheelContext.Provider value={slot}>
          {camera('b')}
          {a ? camera('a') : null}
          <div ref={pane} />
          {other ? (
            <HostActions
              hostRef={pane}
              actions={NO_ACTIONS}
              onRegistry={(registry: ActionsRegistry) => {
                registry.activate();
                return undefined;
              }}
            />
          ) : null}
        </CameraWheelContext.Provider>
      );
    }
    render(
      <WeaselProvider isolate>
        <Host />
      </WeaselProvider>,
    );
    act(() => elsewhere());
    act(() => drop());
    act(() => slot.current?.(new WheelEvent('wheel', { cancelable: true, deltaY: -100 })));
    expect(seen).toEqual(['b']);
  });
});
