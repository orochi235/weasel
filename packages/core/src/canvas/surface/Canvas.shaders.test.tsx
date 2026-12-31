/**
 * Shaders passed at mount must reach the renderer, which is built on the
 * first painted frame — later than any effect on the mounting commit.
 * Canvas.glSmoke.test.tsx can only smoke-test this: its ambient getContext stub has
 * no WebGL2 methods, so no renderer is ever built there.
 */

import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import { Canvas } from '@weasel-js/core/testing/BareCanvas';
import { WeaselRenderer } from '@weasel-js/renderer';
import { registerProgram } from '@weasel-js/renderer';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';

beforeAll(() => {
  const recorder = createGLRecorder();
  const proto = HTMLCanvasElement.prototype as unknown as {
    getContext: (...args: unknown[]) => unknown;
    setPointerCapture: (...args: unknown[]) => void;
    releasePointerCapture: (...args: unknown[]) => void;
  };
  proto.getContext = vi.fn((kind: unknown) => (kind === 'webgl2' ? recorder.gl : null));
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});

afterEach(() => { vi.restoreAllMocks(); });

const waitForFrame = () => new Promise<void>(r => requestAnimationFrame(() => r()));
/** Past the mount frame and any redraw the mount commit queued behind it. */
const settle = async () => { await waitForFrame(); await waitForFrame(); await waitForFrame(); };

const FRAGMENT = `#version 300 es
precision highp float;
out vec4 outColor;
void main() { outColor = vec4(0.0, 0.0, 0.0, 1.0); }`;

describe('Canvas shaders prop', () => {
  it('registers shaders supplied at mount on the renderer it builds', async () => {
    const handle = registerProgram('canvas-shaders-mount', { glsl: { frag: FRAGMENT } });
    const spy = vi.spyOn(WeaselRenderer.prototype, 'registerProgramAsync');

    render(<Canvas width={100} height={100} layers={{}} shaders={[handle]} />);
    await waitForFrame();

    expect(spy.mock.calls.map(([h]) => h.id)).toContain('canvas-shaders-mount');
    spy.mockRestore();
  });

  it('registers a shader added after mount', async () => {
    const first = registerProgram('canvas-shaders-first', { glsl: { frag: FRAGMENT } });
    const second = registerProgram('canvas-shaders-second', { glsl: { frag: FRAGMENT } });

    const { rerender } = render(
      <Canvas width={100} height={100} layers={{}} shaders={[first]} />,
    );
    await waitForFrame();

    const spy = vi.spyOn(WeaselRenderer.prototype, 'registerProgramAsync');
    rerender(<Canvas width={100} height={100} layers={{}} shaders={[first, second]} />);
    await waitForFrame();

    expect(spy.mock.calls.map(([h]) => h.id)).toContain('canvas-shaders-second');
    spy.mockRestore();
  });

  // Nothing else on this canvas asks for a frame, so the renderer's own
  // recompile-on-next-frame would never run without this repaint.
  it('repaints when a program it names is re-registered with new source', async () => {
    const handle = registerProgram('canvas-shaders-hot', { glsl: { frag: FRAGMENT } });
    render(<Canvas width={100} height={100} layers={{}} shaders={[handle]} />);
    await settle();

    const spy = vi.spyOn(WeaselRenderer.prototype, 'render');
    registerProgram('canvas-shaders-hot', { glsl: { frag: FRAGMENT.replace('0.0, 0.0, 0.0', '1.0, 0.0, 0.0') } }, { replace: true });
    await waitForFrame();

    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it('does not repaint for a program it does not name', async () => {
    const handle = registerProgram('canvas-shaders-mine', { glsl: { frag: FRAGMENT } });
    render(<Canvas width={100} height={100} layers={{}} shaders={[handle]} />);
    await settle();

    const spy = vi.spyOn(WeaselRenderer.prototype, 'render');
    registerProgram('canvas-shaders-theirs', { glsl: { frag: FRAGMENT } });
    await waitForFrame();

    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
