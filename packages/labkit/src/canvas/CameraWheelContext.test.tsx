/** A wheel that lands outside a trial's cameras reaches the one it would have over its target, once. */

import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CameraWheelContext, createCameraWheels } from './CameraWheelContext';
import { Stage } from './Stage';

const wheel = (at: { x?: number; y?: number } = {}) =>
  new WheelEvent('wheel', { cancelable: true, deltaY: -100, clientX: at.x, clientY: at.y });

function stages(wheels: ReturnType<typeof createCameraWheels>, seen: string[], ids: string[]) {
  return (
    <CameraWheelContext.Provider value={wheels}>
      {ids.map((id) => (
        <div key={id} data-testid={id}>
          <Stage
            size={{ width: 100, height: 100 }}
            view={{ zoom: 1, pan: { x: 0, y: 0 } }}
            onViewChange={() => seen.push(id)}
          >
            <p>{`mark ${id}`}</p>
          </Stage>
        </div>
      ))}
    </CameraWheelContext.Provider>
  );
}

describe("a trial's cameras", () => {
  it('zoom by the one under the target, whichever was used last', () => {
    const wheels = createCameraWheels();
    const seen: string[] = [];
    const { getByText, getByTestId, rerender } = render(stages(wheels, seen, ['a', 'b']));
    const other = getByTestId('b').querySelector('.lk-stage') as HTMLElement;
    fireEvent.wheel(other, { deltaY: -100 });
    expect(seen).toEqual(['b']);

    const over = wheel();
    act(() => wheels.forward(over, getByText('mark a')));
    expect(seen).toEqual(['b', 'a']);
    expect(over.defaultPrevented).toBe(true);

    const mark = getByText('mark a');
    rerender(stages(wheels, seen, ['b']));
    const gone = wheel();
    act(() => wheels.forward(gone, mark));
    expect(seen).toEqual(['b', 'a']);
    expect(gone.defaultPrevented).toBe(false);
  });
});

describe('createCameraWheels', () => {
  afterEach(() => document.body.replaceChildren());

  /** Elements by id, each hearing the wheels its camera is handed. */
  function cameras(html: string, hosts: string[]) {
    document.body.innerHTML = html;
    const wheels = createCameraWheels();
    const heard: string[] = [];
    const el = (id: string) => document.getElementById(id) as HTMLElement;
    for (const id of hosts) {
      wheels.add({ current: el(id) });
      el(id).addEventListener('wheel', () => heard.push(id));
    }
    const box = (id: string, left: number, right: number) =>
      vi
        .spyOn(el(id), 'getBoundingClientRect')
        .mockReturnValue(new DOMRect(left, 0, right - left, 100));
    return { wheels, heard, el, box };
  }

  it('picks the innermost camera around the target, which may be its own element', () => {
    const { wheels, heard, el } = cameras(
      '<div id="outer"><div id="inner"><p id="mark"></p></div></div>',
      ['inner', 'outer'],
    );
    wheels.forward(wheel(), el('mark'));
    wheels.forward(wheel(), el('inner'));
    // The copy does not bubble: the outer camera hears neither.
    expect(heard).toEqual(['inner', 'inner']);
    wheels.forward(wheel(), el('outer'));
    expect(heard).toEqual(['inner', 'inner', 'outer']);
  });

  it('picks the camera under the pointer when the target wraps cameras', () => {
    const { wheels, heard, el, box } = cameras(
      '<div id="target"><div id="left"></div><div id="right"></div></div>',
      ['left', 'right'],
    );
    box('left', 0, 100);
    box('right', 100, 200);
    wheels.forward(wheel({ x: 150, y: 50 }), el('target'));
    wheels.forward(wheel({ x: 50, y: 50 }), el('target'));
    expect(heard).toEqual(['right', 'left']);
    const between = wheel({ x: 250, y: 50 });
    wheels.forward(between, el('target'));
    expect(heard).toHaveLength(2);
  });

  it('keeps a camera mounted twice until both have left', () => {
    const { wheels, heard, el } = cameras('<div id="a"><p id="mark"></p></div>', []);
    el('a').addEventListener('wheel', () => heard.push('a'));
    const host = { current: el('a') };
    const first = wheels.add(host);
    const second = wheels.add(host);
    first();
    first();
    wheels.forward(wheel(), el('mark'));
    expect(heard).toEqual(['a']);
    second();
    wheels.forward(wheel(), el('mark'));
    expect(heard).toEqual(['a']);
  });

  it('hands a target beside every camera to none', () => {
    const { wheels, heard, el } = cameras('<div id="host"></div><p id="aside"></p>', ['host']);
    wheels.forward(wheel(), el('aside'));
    expect(heard).toEqual([]);
  });
});
