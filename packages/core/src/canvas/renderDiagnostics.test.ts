import { describe, expect, it } from 'vitest';
import { pathFromD } from '@weasel-js/geom';
import { getImageBitmap, registerProgram, type DrawCommand } from '@weasel-js/renderer';
import { __setImageLoaderForTests, _resetImageCacheForTests } from '@weasel-js/renderer/test-seams';
import { reportCommandLosses, settleReporting, type RenderDiagnostic } from './renderDiagnostics';

const INK = { kind: 'solid', color: '#000' } as const;

describe('reportCommandLosses', () => {
  it('reports each marker key a stroke names that nothing registered, once', () => {
    const path = pathFromD('M0 0 L10 0');
    const commands: DrawCommand[] = [
      { kind: 'path', path, stroke: { paint: INK, width: 1, markerStart: 'arrow', markerEnd: 'arow' } },
      { kind: 'group', children: [{ kind: 'path', path, stroke: { paint: INK, width: 1, markerMid: { key: 'arow' } } }] } as DrawCommand,
    ];
    const found: RenderDiagnostic[] = [];
    reportCommandLosses(commands, [], (d) => found.push(d));
    expect(found.filter((d) => d.kind === 'marker')).toEqual([
      expect.objectContaining({ kind: 'marker', subject: 'arow' }),
    ]);
  });

  it('reports a group effect whose program has no GLSL source', () => {
    const blur = registerProgram('diagnostics-wgsl-only-blur', { wgsl: { frag: 'fn fragment(in: Varyings) -> vec4f { return vec4f(0.0); }' } });
    const commands = [{ kind: 'group', effects: [{ program: blur }], children: [] }] as unknown as DrawCommand[];
    const found: RenderDiagnostic[] = [];
    reportCommandLosses(commands, [], (d) => found.push(d));
    expect(found).toEqual([expect.objectContaining({ kind: 'shader', subject: blur.id })]);
  });

  it('reports a picture still loading when it is drawn, as drawn without it', () => {
    _resetImageCacheForTests();
    __setImageLoaderForTests(() => new Promise<ImageBitmap>(() => {}));
    getImageBitmap('pending.png');
    const found: RenderDiagnostic[] = [];
    reportCommandLosses([], ['pending.png'], (d) => found.push(d));
    _resetImageCacheForTests();
    expect(found).toEqual([expect.objectContaining({ kind: 'image', subject: 'pending.png', message: expect.stringMatching(/had not loaded/) })]);
  });
});

describe('settleReporting', () => {
  it('reports a load that throws before it returns a promise, and still starts the ones after it', async () => {
    const started: string[] = [];
    const found: RenderDiagnostic[] = [];
    await settleReporting(['bad', 'good'], (item) => {
      started.push(item);
      if (item === 'bad') throw new Error('no loader');
      return Promise.resolve();
    }, (item, err) => ({ kind: 'font', subject: item, message: String(err) }), (d) => { found.push(d); });
    expect(started).toEqual(['bad', 'good']);
    expect(found).toEqual([{ kind: 'font', subject: 'bad', message: 'Error: no loader' }]);
  });
});
