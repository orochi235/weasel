/** What a retained surface reads beyond its commands: each of these changes with the commands left alone, and the
 *  next frame draws what a direct draw would. */
import { describe, expect, it, vi } from 'vitest';
import type { CommandPaint } from '@weasel-js/paint';
import type { DrawCommand } from '../DrawCommand';
import { registerPaintDrawKindLoader } from '../paintKinds';
import { createGLRecorder } from '../testing/glRecorder';
import { WeaselRenderer } from '../WeaselRenderer';

const retainedRect = (paint: CommandPaint): DrawCommand => ({
  kind: 'group', retain: 'g', children: [
    { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 6, height: 6 }, fill: { paint } },
  ],
});

function renderer() {
  const r = new WeaselRenderer({ gl: createGLRecorder().gl, width: 10, height: 10, dpr: 1 });
  const redrawn = (group: DrawCommand) => {
    r.render([group]);
    return r.lastFrameStats().retained.redrawn;
  };
  return { r, redrawn };
}

describe('a retained group drawn before what it needs', () => {
  it('starts the load of a paint kind whose loader is declared later', () => {
    const { r, redrawn } = renderer();
    const group = retainedRect({ kind: 'late-kind' } as unknown as CommandPaint);
    redrawn(group);
    const load = vi.fn(() => new Promise<never>(() => {}));
    const dispose = registerPaintDrawKindLoader('late-kind', load);
    redrawn(group);
    expect(load).toHaveBeenCalledTimes(1);
    dispose();
    r.dispose();
  });
});
