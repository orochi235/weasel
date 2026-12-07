/**
 * `<HostActions>`: actions join the camera's registry only on the camera's own element, follow the element their ref
 * holds, leave the camera's dispatcher deps alone, and hear only their own actions when they dispatch for themselves.
 */

import { act, render } from '@testing-library/react';
import { type Action, type ActionsRegistry, useDepRegistry, WeaselProvider } from '@weasel-js/core';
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
    defaultBinding: [{ spec: { kind: 'wheel', ...(mods && { mods }) }, opts: { id: `${id}.wheel` } }],
    invoker: { timing: 'immediate', run },
  } as Action;
}

function wheel(el: Element, x = 10, y = 10): void {
  el.dispatchEvent(
    new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -100, clientX: x, clientY: y }),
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
    let deps: ReturnType<typeof useDepRegistry> | null = null;
    let show: (on: boolean) => void = () => {};
    const actions = [wheelAction('test.join', () => {})];
    function Probe() {
      deps = useDepRegistry();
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
          {on ? <HostActions hostRef={host as RefObject<HTMLElement | null>} actions={actions} /> : null}
        </Stage>
      );
    }
    render(<Host />);
    const trace = deps?.get('dispatchTrace');
    const keymaps = deps?.get('keymaps');
    expect(trace).toBeDefined();
    act(() => show(true));
    expect(deps?.get('dispatchTrace')).toBe(trace);
    expect(deps?.get('keymaps')).toBe(keymaps);
  });
});
