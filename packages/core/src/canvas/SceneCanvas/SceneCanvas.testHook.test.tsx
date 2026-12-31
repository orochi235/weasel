/** `testHook={false}` keeps a canvas from answering `window.__weaselTest`, whatever mounted before it. */
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { SceneCanvas } from './SceneCanvas';
import { createScene } from 'core/scene/scene';

type D = { kind: 'rect' };
type L = 'main';
type P = { x: number; y: number; width: number; height: number };

beforeAll(() => {
  const recorder = createGLRecorder();
  const proto = HTMLCanvasElement.prototype as unknown as {
    getContext: (...args: unknown[]) => unknown;
  };
  proto.getContext = vi.fn((kind: unknown) => (kind === 'webgl2' ? recorder.gl : null));
  window.history.replaceState(null, '', '/?test=1');
});
afterAll(() => {
  window.history.replaceState(null, '', '/');
});
afterEach(() => {
  cleanup();
  delete window.__weaselTest;
});

const sceneOf = () => createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });

describe('<SceneCanvas testHook>', () => {
  it('leaves the hook to the next canvas when the first mounted says false', () => {
    const chrome = sceneOf();
    const document = sceneOf();
    const id = document.add({
      kind: 'mark', data: { kind: 'rect' }, layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 },
    });
    render(
      <>
        <SceneCanvas<D, L, P> scene={chrome} width={100} height={100} testHook={false} />
        <SceneCanvas<D, L, P> scene={document} width={100} height={100} />
      </>,
    );
    expect(window.__weaselTest?.getScene()?.nodes.map((n) => n.id)).toEqual([id]);
  });

  it('installs no hook for a lone canvas that says false', () => {
    render(<SceneCanvas<D, L, P> scene={sceneOf()} width={100} height={100} testHook={false} />);
    expect(window.__weaselTest).toBeUndefined();
  });
});
