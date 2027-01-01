import { describe, expect, it, vi } from 'vitest';
import { mat3 } from '@weasel-js/geom';
import type { CommandPaint } from '@weasel-js/paint';
import type { DrawCommand, GroupDrawCommand } from '../DrawCommand';
import { blur, vignette } from '../effects/builtins';
import type { Effect } from '../effects/types';
import { effectsWindow } from './groupEffects';
import { createGLRecorder } from '../testing/glRecorder';
import { registerPaintDrawKind } from '../paintKinds';
import { WeaselRenderer } from '../WeaselRenderer';

const BUFFER = { x: 0, y: 0, width: 400, height: 300 };
const rect = (x: number, y: number, width: number, height: number): DrawCommand => ({
  kind: 'path', path: { kind: 'rect', x, y, width, height }, fill: { paint: { color: '#fff' } },
});
const unknownReach: Effect = { program: { id: 'unknown-reach', effect: true } };
const at = (g: Partial<GroupDrawCommand>, window = BUFFER) =>
  effectsWindow({ kind: 'group', children: [], ...g }, mat3.identity(), window, 400, 300, 1, 4096);

describe('effectsWindow', () => {
  it('preserves the original framebuffer coordinates of a registered path paint', () => {
    const stop = registerPaintDrawKind({
      id: 'raw-effects-paint',
      programs: { 'raw-effects-program': { glsl: { vert: 'void main() {}', frag: 'void main() { vec4 pixel = gl_FragCoord; }' } } },
    });
    try {
      const painted: DrawCommand = {
        kind: 'path', path: { kind: 'rect', x: 100, y: 100, width: 20, height: 10 },
        fill: { paint: { kind: 'raw-effects-paint' } as unknown as CommandPaint },
      };
      expect(at({ isolate: true, children: [painted] })).toEqual(BUFFER);
      expect(at({ effects: blur({ radius: 4 }), children: [painted] })).toEqual(BUFFER);
    } finally {
      stop();
    }
  });

  it('covers a small blurred group and its reach, rounded up, inside the buffer', () => {
    const w = at({ effects: blur({ radius: 4 }), children: [rect(100, 100, 20, 10)] })!;
    expect(w).toEqual({ x: 91, y: 91, width: 64, height: 64 });
  });

  it('reaches past the buffer as far as the blur reads', () => {
    const w = at({ effects: blur({ radius: 4 }), children: [rect(-100, 10, 120, 10)] })!;
    expect(w.x).toBe(-8);
  });

  it('keeps a rounded window inside the buffer when the group was', () => {
    const w = at({ effects: blur({ radius: 4 }), children: [rect(370, 270, 10, 10)] })!;
    expect(w.x + w.width).toBe(400);
    expect(w.y + w.height).toBe(300);
  });

  it('is null when nothing reaches the window', () => {
    expect(at({ effects: blur({ radius: 4 }), children: [rect(-100, 10, 50, 10)] })).toBeNull();
  });

  it.each([0, 0.01])('keeps the blur input outside the frame after a vignette at amount %s', (amount) => {
    const effects = [...vignette({ amount }), ...blur({ radius: 6 })];
    expect(at({ effects, children: [rect(10, -5, 20, 3)] })).toEqual({ x: -12, y: -12, width: 424, height: 324 });
  });

  it('lets a local filling pass cover the window even for an empty group', () => {
    const [local] = blur({ radius: 1 });
    const effect = { ...local, reach: 0, fills: true };
    expect(at({ effects: [effect] })).toEqual(BUFFER);
  });

  it('runs an effect with no reach over the drawing buffer, whatever the window', () => {
    expect(at({ effects: [unknownReach], children: [rect(10, 10, 5, 5)] }, { x: 5, y: 5, width: 50, height: 50 }))
      .toEqual(BUFFER);
  });

  it('keeps the drawing buffer as the input when an unknown-reach effect clears outside its group', () => {
    const window = { x: -20, y: -10, width: 100, height: 80 };
    expect(at({ composite: 'copy', effects: [unknownReach] }, window))
      .toEqual(BUFFER);
  });

  it('covers the window alone for a filling effect that reads nothing around it', () => {
    const window = { x: -20, y: -10, width: 100, height: 80 };
    expect(at({ composite: 'copy', effects: vignette({ amount: 1 }) }, window)).toEqual(window);
  });

  it('includes offscreen input when a blurred source-in group reaches the drawing', () => {
    expect(at({ composite: 'source-in', effects: blur({ radius: 4 }), children: [rect(-5, 10, 3, 5)] }))
      .toEqual({ x: -8, y: -8, width: 416, height: 316 });
  });

  it('spends a capped side on the visible part first, then on the margins its effects read', () => {
    const group: GroupDrawCommand = { kind: 'group', effects: blur({ radius: 4 }), children: [rect(-100, 10, 500, 10)] };
    const capped = (maxSide: number) => effectsWindow(group, mat3.identity(), BUFFER, 400, 300, 1, maxSide)!;
    expect(capped(400)).toMatchObject({ x: 0, width: 400 });
    expect(capped(404)).toMatchObject({ x: -2, width: 404 });
  });

  it('runs a composite that clears outside its group over the whole window', () => {
    expect(at({ composite: 'destination-in', children: [rect(10, 10, 5, 5)] })).toEqual(BUFFER);
  });
});

describe('an offscreen pass', () => {
  // WebGPU refuses a viewport past its target's bounds, so an effects
  // buffer's offset rides the projection instead.
  const viewportsOf = (commands: DrawCommand[]): number[][] => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 400, height: 300, dpr: 1 });
    r.render(commands);
    r.dispose();
    return rec.calls.filter((c) => c.name === 'viewport').map((c) => c.args as number[]);
  };

  it('for a group\'s effects sets no viewport left of or below its buffer\'s corner', () => {
    const viewports = viewportsOf([{ kind: 'group', effects: blur({ radius: 4 }), children: [rect(200, 100, 20, 10)] }]);
    expect(viewports.length).toBeGreaterThan(1);
    for (const [x, y] of viewports) expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
  });
});

describe('a composite that clears outside its group', () => {
  it('lands over the whole window when the group\'s buffer is capped short of it', () => {
    const rec = createGLRecorder();
    const parameter = rec.gl.getParameter.bind(rec.gl);
    rec.gl.getParameter = (name: number) => name === rec.gl.MAX_TEXTURE_SIZE ? 128 : parameter(name);
    const r = new WeaselRenderer({ gl: rec.gl, width: 400, height: 300, dpr: 1 });
    rec.reset();
    r.render([{ kind: 'group', composite: 'destination-in', children: [rect(10, 10, 5, 5)] }]);
    r.dispose();
    const composite = rec.calls.map((call) => /^draw(Arrays|Elements)/.test(call.name)).lastIndexOf(true);
    const viewports = rec.calls.slice(0, composite).filter((call) => call.name === 'viewport').map((call) => call.args);
    expect(viewports).toContainEqual([0, 0, 128, 128]);
    expect(viewports.at(-1)).toEqual([0, 0, 400, 300]);
  });
});

describe('a group whose effect has no program', () => {
  it('leaves the effects that run reading as far past the buffer as they do alone', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const viewports = (effects: GroupDrawCommand['effects']) => {
      const rec = createGLRecorder();
      const r = new WeaselRenderer({ gl: rec.gl, width: 400, height: 300, dpr: 1 });
      r.render([{ kind: 'group', effects, children: [rect(402, 10, 20, 20)] }]);
      r.dispose();
      return rec.calls.filter((c) => c.name === 'viewport').map((c) => c.args);
    };
    const alone = viewports(blur({ radius: 4 }));
    expect(alone.length).toBeGreaterThan(1);
    const missing = { program: { id: 'group-effects-test-unavailable', effect: true as const } };
    expect(viewports([...blur({ radius: 4 }), missing])).toEqual(alone);
    warn.mockRestore();
  });

  it('paints its children straight through, each faded on its own, rather than isolating them', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 400, height: 300, dpr: 1 });
    rec.reset();
    r.render([{
      kind: 'group', alpha: 0.5,
      effects: [{ program: { id: 'group-effects-test-never-registered', effect: true }, uniforms: {} }],
      children: [rect(10, 10, 20, 20), rect(20, 20, 20, 20)],
    } as DrawCommand]);
    r.dispose();
    warn.mockRestore();
    expect(rec.calls.filter((c) => c.name === 'createFramebuffer')).toHaveLength(0);
  });
});
