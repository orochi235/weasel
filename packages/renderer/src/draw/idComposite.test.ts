import { describe, expect, it } from 'vitest';
import type { DrawCommand } from '../DrawCommand';
import { blur } from '../effects/builtins';
import { createGLRecorder } from '../testing/glRecorder';
import { WeaselRenderer } from '../WeaselRenderer';

/** Alpha lowered by half, everything else as it was. */
const FADE = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, -0.5];

describe('a group with effects under a color matrix, in an id frame', () => {
  it('claims ids at the alpha its color matrix maps to', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    rec.reset();
    const rect: DrawCommand = {
      kind: 'path', path: { kind: 'rect', x: 10, y: 10, width: 20, height: 20 }, fill: { paint: { color: '#fff' } },
    };
    r.renderIds([{ kind: 'group', pickId: 7, effects: blur({ radius: 2 }), colorMatrix: FADE, children: [rect] }]);
    const asked = (name: string) => rec.calls.filter((c) => c.name === 'getUniformLocation' && c.args[1] === name);
    const idProgram = asked('u_groupId')[0]!.args[0];
    const bias = asked('u_colorBias').find((c) => c.args[0] === idProgram);
    expect(bias).toBeDefined();
    const writes = rec.calls.filter((c) => c.name === 'uniform4f' && c.args[0] === bias!.result);
    expect(writes.map((c) => c.args.slice(1))).toContainEqual([0, 0, 0, -0.5]);
  });
});

describe('the id composite under an operator other than source-over', () => {
  it('is given the operator\'s factors, each read off the group\'s alpha and the parent\'s, and source-over none', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    rec.reset();
    const rect: DrawCommand = {
      kind: 'path', path: { kind: 'rect', x: 10, y: 10, width: 20, height: 20 }, fill: { paint: { color: '#fff' } },
    };
    r.renderIds([
      { kind: 'group', pickId: 7, composite: 'destination-out', children: [rect] },
      { kind: 'group', pickId: 8, composite: 'source-in', children: [rect] },
      { kind: 'group', pickId: 9, effects: blur({ radius: 2 }), children: [rect] },
    ]);
    const written = (name: string) => {
      const at = rec.calls.find((c) => c.name === 'getUniformLocation' && c.args[1] === name);
      return rec.calls.filter((c) => c.name === 'uniform4f' && c.args[0] === at!.result).map((c) => c.args.slice(1));
    };
    expect(written('u_blendSource')).toEqual([[0, 0, 0, 1], [0, 0, 1, 1], [0, 0, 0, 0]]);
    expect(written('u_blendDest')).toEqual([[1, -1, 0, 0], [0, 0, 0, 0]]);
  });
});

