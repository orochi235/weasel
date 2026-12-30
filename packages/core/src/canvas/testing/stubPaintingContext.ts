import { vi } from 'vitest';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';

/** Give canvases a recording WebGL2 context, so a `<Canvas>` in jsdom binds a renderer and paints. Returns what
 *  puts `getContext` back, so `beforeAll(stubPaintingContext)` restores it after the file's tests. */
export function stubPaintingContext(): () => void {
  const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
  const own = Object.getOwnPropertyDescriptor(proto, 'getContext');
  const { gl } = createGLRecorder();
  proto.getContext = vi.fn((kind: unknown) => (kind === 'webgl2' ? gl : null));
  return () => {
    if (own) Object.defineProperty(proto, 'getContext', own);
    else delete (proto as Partial<typeof proto>).getContext;
  };
}
