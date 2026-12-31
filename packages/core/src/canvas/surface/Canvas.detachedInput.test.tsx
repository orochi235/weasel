/**
 * A detached `<Canvas>` renders nothing until its input element is there, as `paintInto` documents, and paints
 * once it arrives.
 */
import { describe, it, expect, beforeAll, vi } from 'vitest';
import { render, act } from '@testing-library/react';
import { Canvas } from '@weasel-js/core/testing/BareCanvas';
import type { RenderLayer } from '../../core/layers/render';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';

beforeAll(() => {
  const recorder = createGLRecorder();
  const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
  proto.getContext = vi.fn((kind: unknown) => (kind === 'webgl2' ? recorder.gl : null));
});

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

describe('<Canvas paintInto> before its input element', () => {
  it('binds and paints nothing while the input element is null, and paints once it arrives', async () => {
    const shared = document.createElement('canvas');
    const input = document.createElement('div');
    document.body.append(shared, input);
    // The spy lands on the prototype, which the renderer's warm-up scratch canvas also calls: count `shared`'s own.
    const bind = vi.spyOn(shared, 'getContext');
    const boundShared = () => bind.mock.contexts.filter((c) => c === shared).length;
    const draw = vi.fn(() => []);
    const probe: RenderLayer<unknown> = { id: 'probe', label: 'Probe', draw };
    const pane = (inputElement: HTMLElement | null) => (
      <Canvas width={100} height={80} layers={{ probe: { layer: probe } }} paintInto={{ canvas: shared, x: 0, y: 0 }} inputElement={inputElement} />
    );
    const { rerender, unmount } = render(pane(null));
    await frame();
    await frame();
    expect(boundShared()).toBe(0);
    expect(draw).not.toHaveBeenCalled();

    act(() => { rerender(pane(input)); });
    await frame();
    expect(draw).toHaveBeenCalled();

    unmount();
    shared.remove();
    input.remove();
  });
});
