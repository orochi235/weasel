/**
 * `<HostActions>`: actions join the camera's registry only on the camera's own element, follow the element their ref
 * holds, leave the camera's dispatcher deps alone, and hear only their own actions when they dispatch for themselves.
 */

import { act, render } from '@testing-library/react';
import { WeaselProvider } from '@weasel-js/core';
import type { Action, ActionsRegistry } from '@weasel-js/routing';
import { InputScope, useDepRegistry } from '@weasel-js/routing/react';
import { type RefObject, useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ViewTransform2D } from '../instrument/types';
import { CameraContext, type CameraContextValue } from './cameraScope';
import { HostActions } from './HostActions';
import { Stage } from './Stage';

function wheelAction(id: string, run: () => void, mods?: { ctrl?: boolean }): Action {
  return {
    id,
    label: id,
    defaultBinding: [
      { spec: { kind: 'wheel', ...(mods && { mods }) }, opts: { id: `${id}.wheel` } },
    ],
    invoker: { timing: 'immediate', run },
  } as Action;
}

function wheel(el: Element, x = 10, y = 10): void {
  el.dispatchEvent(
    new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      deltaY: -100,
      clientX: x,
      clientY: y,
    }),
  );
}

describe('<HostActions>', () => {
  it('calls onRegistry once its actions are registered', () => {
    const seen: (Action | undefined)[] = [];
    const action = wheelAction('test.host', () => {});
    const actions = [action];
    const onRegistry = (registry: ActionsRegistry) => {
      seen.push(registry.list().find((a) => a.id === action.id));
      return undefined;
    };
    function Host() {
      const ref = useRef<HTMLDivElement | null>(null);
      return (
        <div ref={ref}>
          <HostActions hostRef={ref} actions={actions} onRegistry={onRegistry} />
        </div>
      );
    }
    render(
      <WeaselProvider isolate>
        <Host />
      </WeaselProvider>,
    );
    expect(seen).toEqual([action]);
  });

  it("leaves the camera's dispatcher deps alone when it joins the camera", () => {
    const probe: { deps: ReturnType<typeof useDepRegistry> | null } = { deps: null };
    let show: (on: boolean) => void = () => {};
    const actions = [wheelAction('test.join', () => {})];
    function Probe() {
      probe.deps = useDepRegistry();
      return null;
    }
    function Host() {
      const [on, setOn] = useState(false);
      show = setOn;
      const host = useRef<HTMLDivElement | null>(null);
      return (
        <Stage
          size={{ width: 100, height: 100 }}
          view={{ zoom: 1, pan: { x: 0, y: 0 } }}
          onViewChange={() => {}}
          hostRef={host}
        >
          <Probe />
          {on ? (
            <HostActions hostRef={host as RefObject<HTMLElement | null>} actions={actions} />
          ) : null}
        </Stage>
      );
    }
    render(<Host />);
    const trace = probe.deps?.get('dispatchTrace');
    const keymaps = probe.deps?.get('keymaps');
    expect(trace).toBeDefined();
    act(() => show(true));
    expect(probe.deps?.get('dispatchTrace')).toBe(trace);
    expect(probe.deps?.get('keymaps')).toBe(keymaps);
  });

  it('routes a nested input scope’s host actions through the matching camera', () => {
    const run = vi.fn();
    const actions = [wheelAction('test.nested', run)];
    function Host() {
      const ref = useRef<HTMLDivElement | null>(null);
      return (
        <Stage
          size={{ width: 100, height: 100 }}
          view={{ zoom: 1, pan: { x: 0, y: 0 } }}
          onViewChange={() => {}}
          hostRef={ref}
          gestures={{ wheel: false }}
        >
          <InputScope>
            <HostActions hostRef={ref} actions={actions} />
          </InputScope>
        </Stage>
      );
    }
    const { container } = render(<Host />);
    act(() => wheel(container.querySelector('.lk-stage') as Element));
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('leaves a wheel it has no binding for to the stage around it', () => {
    const seen: ViewTransform2D[] = [];
    const own = vi.fn();
    const actions = [wheelAction('test.pane', own, { ctrl: true })];
    function Pane() {
      const ref = useRef<HTMLDivElement | null>(null);
      return (
        <div ref={ref} className="lk-test-pane">
          <HostActions hostRef={ref} actions={actions} />
        </div>
      );
    }
    const { container } = render(
      <Stage
        size={{ width: 100, height: 100 }}
        view={{ zoom: 1, pan: { x: 0, y: 0 } }}
        onViewChange={(v) => seen.push(v)}
      >
        <Pane />
      </Stage>,
    );
    const pane = container.querySelector('.lk-test-pane') as HTMLElement;
    pane.getBoundingClientRect = () => new DOMRect(20, 20, 50, 50);
    act(() => wheel(pane, 40, 30));
    expect(own).not.toHaveBeenCalled();
    const last = seen.at(-1);
    if (!last) throw new Error('the stage did not zoom');
    // Anchored where the wheel was on the stage, not on the pane.
    expect((40 - last.pan.x) / last.zoom).toBeCloseTo(40);
    expect((30 - last.pan.y) / last.zoom).toBeCloseTo(30);
  });

  it('dispatches on the element its ref holds after a swap', () => {
    const run = vi.fn();
    const actions = [wheelAction('test.swap', run)];
    let swap: () => void = () => {};
    function Host() {
      const [key, setKey] = useState(0);
      swap = () => setKey((k) => k + 1);
      const ref = useRef<HTMLDivElement | null>(null);
      return (
        <>
          <div key={key} ref={ref} className="lk-test-host" />
          <HostActions hostRef={ref} actions={actions} />
        </>
      );
    }
    const { container } = render(
      <WeaselProvider isolate>
        <Host />
      </WeaselProvider>,
    );
    act(() => swap());
    act(() => wheel(container.querySelector('.lk-test-host') as Element));
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("dispatches for a host that appears while the camera's element is missing too", () => {
    const run = vi.fn();
    const actions = [wheelAction('test.later', run)];
    let attach: () => void = () => {};
    function Host() {
      const [shown, setShown] = useState(false);
      attach = () => setShown(true);
      const ref = useRef<HTMLDivElement | null>(null);
      const cam = useRef<HTMLDivElement | null>(null);
      const [camera] = useState<CameraContextValue>(() => ({
        view: { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), set: () => {} },
        frame: { originPx: { x: 0, y: 0 }, yDir: 1 },
        element: () => cam.current,
      }));
      return (
        <CameraContext.Provider value={camera}>
          {shown ? <div ref={cam} className="lk-test-camera" /> : null}
          {shown ? <div ref={ref} className="lk-test-pane" /> : null}
          <HostActions hostRef={ref} actions={actions} />
        </CameraContext.Provider>
      );
    }
    const { container } = render(
      <WeaselProvider isolate>
        <Host />
      </WeaselProvider>,
    );
    act(() => attach());
    act(() => wheel(container.querySelector('.lk-test-pane') as Element));
    expect(run).toHaveBeenCalledTimes(1);
  });
});
