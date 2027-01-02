import { describe, expect, it, vi, beforeAll } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { Canvas } from '@weasel-js/core/testing/BareCanvas';
import { SceneCanvas } from '../SceneCanvas/SceneCanvas';
import { createScene } from 'core/scene/scene';
import { gateLayer } from 'core/layers/gateLayer';
import type { RenderLayer } from 'core/layers/render';
import { stubCanvasContext } from '../testing/stubCanvasContext';

beforeAll(stubCanvasContext);

describe('hover on a layer nobody can see', () => {
  const tracker = (onUncapturedMove: () => void): RenderLayer<unknown> => ({
    id: 'tracker', label: 'tracker', space: 'screen', draw: () => [], onUncapturedMove,
  });

  it('is not delivered to a layer hidden by layerVisibility', () => {
    const moveSpy = vi.fn();
    const layers = { tracker: { layer: tracker(moveSpy) } };
    const { container, rerender } = render(
      <Canvas width={100} height={100} layers={layers} layerVisibility={{ tracker: false }} />,
    );
    fireEvent.pointerMove(container.querySelector('canvas')!, { clientX: 10, clientY: 20 });
    expect(moveSpy).not.toHaveBeenCalled();

    rerender(<Canvas width={100} height={100} layers={layers} layerVisibility={{ tracker: true }} />);
    fireEvent.pointerMove(container.querySelector('canvas')!, { clientX: 10, clientY: 20 });
    expect(moveSpy).toHaveBeenCalledTimes(1);
  });

  it('is not delivered to a layer left out of layerOrder', () => {
    const moveSpy = vi.fn();
    const { container } = render(
      <Canvas width={100} height={100} layers={{ tracker: { layer: tracker(moveSpy) } }} layerOrder={[]} />,
    );
    fireEvent.pointerMove(container.querySelector('canvas')!, { clientX: 10, clientY: 20 });
    expect(moveSpy).not.toHaveBeenCalled();
  });

  it('is not delivered through a detached input element either', () => {
    const moveSpy = vi.fn();
    const input = document.createElement('div');
    const surface = document.createElement('canvas');
    document.body.append(input);
    render(
      <Canvas
        width={100} height={100} layers={{ tracker: { layer: tracker(moveSpy) } }}
        layerVisibility={{ tracker: false }}
        paintInto={{ canvas: surface, x: 0, y: 0 }} inputElement={input}
      />,
    );
    input.dispatchEvent(new PointerEvent('pointermove', { clientX: 10, clientY: 20, bubbles: true }));
    expect(moveSpy).not.toHaveBeenCalled();
    input.remove();
  });
});

describe('input ownership in a detached host', () => {
  function setup() {
    const input = document.createElement('div');
    input.tabIndex = 0;
    document.body.append(input);
    const canvas = document.createElement('canvas');
    const move = vi.fn();
    const leave = vi.fn();
    const layer: RenderLayer<unknown> = {
      id: 'tracker', label: 'tracker', space: 'screen', draw: () => [],
      onUncapturedMove: move, onUncapturedLeave: leave,
    };
    const pane = render(<Canvas width={100} height={100} layers={{ tracker: { layer } }}
      paintInto={{ canvas, x: 0, y: 0 }} inputElement={input} />);
    return { input, move, leave, cleanup: () => { pane.unmount(); input.remove(); } };
  }

  it('keeps focus in a shadowed text input during a press', () => {
    const host = setup();
    try {
      const shadowHost = document.createElement('div');
      host.input.append(shadowHost);
      const shadow = shadowHost.attachShadow({ mode: 'open' });
      const field = document.createElement('input');
      shadow.append(field);
      field.focus();
      fireEvent.pointerDown(field, { bubbles: true, composed: true, buttons: 1 });
      expect(shadow.activeElement).toBe(field);
    } finally {
      host.cleanup();
    }
  });

  it('clears layer hover when the pointer enters a nested scene canvas', () => {
    const host = setup();
    try {
      const scene = createScene({ systemLayers: [{ id: 'main' }] });
      const nested = render(<SceneCanvas scene={scene} width={100} height={100} />, { container: host.input });
      fireEvent.pointerMove(host.input, { clientX: 10, clientY: 20 });
      expect(host.move).toHaveBeenCalledOnce();
      fireEvent.pointerMove(nested.container.querySelector('canvas')!, { clientX: 10, clientY: 20 });
      expect(host.move).toHaveBeenCalledOnce();
      expect(host.leave).toHaveBeenCalledOnce();
    } finally {
      host.cleanup();
    }
  });

  it('clears layer hover when a move arrives with a button held', () => {
    const host = setup();
    try {
      fireEvent.pointerMove(host.input, { clientX: 10, clientY: 20 });
      expect(host.move).toHaveBeenCalledOnce();
      fireEvent.pointerMove(host.input, { clientX: 10, clientY: 20, buttons: 1 });
      expect(host.move).toHaveBeenCalledOnce();
      expect(host.leave).toHaveBeenCalledOnce();
    } finally {
      host.cleanup();
    }
  });
});

describe('hover while a pointer is held', () => {
  it('stays off until the last of two pointers is released', () => {
    const moveSpy = vi.fn();
    const layer: RenderLayer<unknown> = {
      id: 'tracker', label: 'tracker', space: 'screen', draw: () => [], onUncapturedMove: moveSpy,
    };
    const { container } = render(<Canvas width={100} height={100} layers={{ tracker: { layer } }} />);
    const canvas = container.querySelector('canvas')!;
    fireEvent.pointerDown(canvas, { pointerId: 1 });
    fireEvent.pointerDown(canvas, { pointerId: 2 });
    fireEvent.pointerUp(canvas, { pointerId: 1 });
    fireEvent.pointerMove(canvas, { pointerId: 2, clientX: 10, clientY: 20 });
    expect(moveSpy).not.toHaveBeenCalled();
    fireEvent.pointerUp(canvas, { pointerId: 2 });
    fireEvent.pointerMove(canvas, { pointerId: 2, clientX: 10, clientY: 20 });
    expect(moveSpy).toHaveBeenCalledTimes(1);
  });
});

describe('hover as the painted stack changes', () => {
  const hud = (id: string, move: () => void, leave: () => void): RenderLayer<unknown> => ({
    id, label: id, space: 'screen', draw: () => [], onUncapturedMove: move, onUncapturedLeave: leave,
  });
  const move = (canvas: Element) => fireEvent.pointerMove(canvas, { clientX: 10, clientY: 20 });

  it('leaves a closed gate and stops delivering moves to it', () => {
    const moveSpy = vi.fn();
    const leaveSpy = vi.fn();
    let open = true;
    const layer = gateLayer({ layer: hud('hud', moveSpy, leaveSpy), visible: () => open });
    const { container, unmount } = render(<Canvas width={100} height={100} layers={{ hud: { layer } }} />);
    const canvas = container.querySelector('canvas')!;
    move(canvas);
    open = false;
    move(canvas);
    expect(moveSpy).toHaveBeenCalledOnce();
    expect(leaveSpy).toHaveBeenCalledOnce();
    unmount();
    expect(leaveSpy).toHaveBeenCalledOnce();
  });

  it('leaves a hovered layer on canvas unmount', () => {
    const leaveSpy = vi.fn();
    const { container, unmount } = render(
      <Canvas width={100} height={100} layers={{ hud: { layer: hud('hud', vi.fn(), leaveSpy) } }} />,
    );
    move(container.querySelector('canvas')!);
    unmount();
    expect(leaveSpy).toHaveBeenCalledOnce();
  });

  it('tells a hovered layer it was left when it is hidden, with the pointer standing still', () => {
    const moveSpy = vi.fn();
    const leaveSpy = vi.fn();
    const layers = { hud: { layer: hud('hud', moveSpy, leaveSpy) } };
    const { container, rerender } = render(<Canvas width={100} height={100} layers={layers} />);
    const canvas = container.querySelector('canvas')!;
    move(canvas);
    expect(moveSpy).toHaveBeenCalledTimes(1);

    rerender(<Canvas width={100} height={100} layers={layers} layerVisibility={{ hud: false }} />);
    expect(leaveSpy).toHaveBeenCalledTimes(1);

    move(canvas);
    fireEvent.pointerLeave(canvas);
    expect(moveSpy).toHaveBeenCalledTimes(1);
    expect(leaveSpy).toHaveBeenCalledTimes(1);
  });

  it('tells a hovered layer it was left when it is removed', () => {
    const moveSpy = vi.fn();
    const leaveSpy = vi.fn();
    const { container, rerender } = render(
      <Canvas width={100} height={100} layers={{ hud: { layer: hud('hud', moveSpy, leaveSpy) } }} />,
    );
    const canvas = container.querySelector('canvas')!;
    move(canvas);
    rerender(<Canvas width={100} height={100} layers={{}} />);
    expect(leaveSpy).toHaveBeenCalledTimes(1);
    fireEvent.pointerLeave(canvas);
    expect(leaveSpy).toHaveBeenCalledTimes(1);
  });

  it('sends no leave to a layer hidden before the pointer entered', () => {
    const moveSpy = vi.fn();
    const leaveSpy = vi.fn();
    const { container } = render(
      <Canvas
        width={100} height={100} layers={{ hud: { layer: hud('hud', moveSpy, leaveSpy) } }}
        layerVisibility={{ hud: false }}
      />,
    );
    const canvas = container.querySelector('canvas')!;
    move(canvas);
    fireEvent.pointerLeave(canvas);
    expect(moveSpy).not.toHaveBeenCalled();
    expect(leaveSpy).not.toHaveBeenCalled();
  });

  it('hovers only the instance of a duplicated id that is painted, under an explicit order', () => {
    const firstMove = vi.fn();
    const firstLeave = vi.fn();
    const lastMove = vi.fn();
    const lastLeave = vi.fn();
    const { container } = render(
      <Canvas
        width={100} height={100}
        layers={{ a: { layer: hud('dup', firstMove, firstLeave) }, b: { layer: hud('dup', lastMove, lastLeave) } }}
        layerOrder={['dup']}
      />,
    );
    const canvas = container.querySelector('canvas')!;
    move(canvas);
    fireEvent.pointerLeave(canvas);
    expect(firstMove).not.toHaveBeenCalled();
    expect(firstLeave).not.toHaveBeenCalled();
    expect(lastMove).toHaveBeenCalledTimes(1);
    expect(lastLeave).toHaveBeenCalledTimes(1);
  });
});
