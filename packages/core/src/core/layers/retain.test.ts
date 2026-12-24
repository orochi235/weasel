import { describe, expect, it } from 'vitest';
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/renderer';
import { drawLayers, type LayerCommandCache, type LayerRetainPolicy, type RenderLayer } from './render';
import type { View } from 'core/viewport/view';

const DIMS = { width: 100, height: 100, dpr: 1 };
const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const POLICY: LayerRetainPolicy = { minCommands: 3 };

function rects(n: number): DrawCommand[] {
  return Array.from({ length: n }, (_, i) => ({
    kind: 'path' as const,
    path: { kind: 'rect' as const, x: i, y: 0, width: 1, height: 1 },
    fill: { paint: { kind: 'solid' as const, color: '#fff' } },
  }));
}

function layer(over: Partial<RenderLayer<number>> = {}, size = 4): RenderLayer<number> {
  const cmds = rects(size);
  return { id: 'big', label: 'Big', draw: () => cmds, deps: (d) => [d], ...over };
}

/** The `retain` each frame's top-level groups carried, frame by frame. */
function frames(
  l: RenderLayer<number>, inputs: { data: number; view?: View }[], policy: LayerRetainPolicy | false = POLICY,
): (string | undefined)[] {
  const cache: LayerCommandCache = new Map();
  return inputs.map(({ data, view }) => {
    const out = drawLayers([l], data, {}, undefined, view ?? VIEW, DIMS, cache, undefined, undefined, undefined, policy);
    return out[0]?.kind === 'group' ? (out[0] as GroupDrawCommand).retain : undefined;
  });
}

describe('drawLayers retaining a layer', () => {
  it('retains a layer from the frame after its deps last changed', () => {
    expect(frames(layer(), [{ data: 1 }, { data: 1 }, { data: 1 }, { data: 2 }, { data: 2 }]))
      .toEqual([undefined, 'big', 'big', undefined, 'big']);
  });

  it('counts effects a function gives toward the lower minimum, and reads it on every frame', () => {
    const seen: number[] = [];
    const fx = [{ program: 'fx' }] as unknown as readonly never[];
    const policy = { minCommands: 100, minCommandsWithEffects: 3 };
    const twice = [{ data: 1 }, { data: 1 }];
    expect(frames(layer({ effects: (_v, dims) => { seen.push(dims.dpr); return fx; } }), twice, policy)).toEqual([undefined, 'big']);
    expect(seen).toEqual([1, 1]);
    expect(frames(layer({ effects: () => [] }), twice, policy)).toEqual([undefined, undefined]);
  });

  it('retains a world layer through a pan, which the renderer moves its surface with', () => {
    const moved = { x: 5, y: 0, scale: { x: 1, y: 1 } };
    expect(frames(layer(), [{ data: 1 }, { data: 1 }, { data: 1, view: moved }, { data: 1, view: moved }]))
      .toEqual([undefined, 'big', 'big', 'big']);
  });

  it('does not retain a world layer through a zoom', () => {
    const zoomed = { x: 0, y: 0, scale: { x: 2, y: 2 } };
    expect(frames(layer(), [{ data: 1 }, { data: 1 }, { data: 1, view: zoomed }, { data: 1, view: zoomed }]))
      .toEqual([undefined, 'big', undefined, 'big']);
  });

  it('retains a screen layer through a moving view, wrapping its commands to carry the id', () => {
    const moved = { x: 5, y: 0, scale: { x: 1, y: 1 } };
    expect(frames(layer({ space: 'screen' }), [{ data: 1 }, { data: 1, view: moved }]))
      .toEqual([undefined, 'big']);
  });

  it('leaves a layer below the threshold, unless it asks', () => {
    expect(frames(layer({}, 2), [{ data: 1 }, { data: 1 }])).toEqual([undefined, undefined]);
    expect(frames(layer({ retain: true }, 2), [{ data: 1 }, { data: 1 }])).toEqual([undefined, 'big']);
  });

  it('counts commands inside groups, not the groups', () => {
    const nested: DrawCommand[] = [{ kind: 'group', children: [{ kind: 'group', children: rects(3) }] }];
    expect(frames(layer({ draw: () => nested }), [{ data: 1 }, { data: 1 }])).toEqual([undefined, 'big']);
  });

  it('never retains a layer that opts out or has no deps, or under a false policy', () => {
    expect(frames(layer({ retain: false }), [{ data: 1 }, { data: 1 }])).toEqual([undefined, undefined]);
    expect(frames(layer({ deps: undefined }), [{ data: 1 }, { data: 1 }])).toEqual([undefined, undefined]);
    expect(frames(layer(), [{ data: 1 }, { data: 1 }], false)).toEqual([undefined, undefined]);
  });

  it('retains a layer running effects passes from its own, lower threshold', () => {
    const effects = [{ program: { id: 'fx', effect: true as const } }];
    const policy: LayerRetainPolicy = { minCommands: 5, minCommandsWithEffects: 2 };
    const held = [{ data: 1 }, { data: 1 }];
    expect(frames(layer({}, 2), held, policy)).toEqual([undefined, undefined]);
    expect(frames(layer({ effects }, 2), held, policy)).toEqual([undefined, 'big']);
    const inner = [{ kind: 'group' as const, effects, children: rects(2) }];
    expect(frames(layer({ draw: () => inner }), held, policy)).toEqual([undefined, 'big']);
    expect(frames(layer({ effects }, 1), held, policy)).toEqual([undefined, undefined]);
    // Unset, it is the lesser of `minCommands` and the default's.
    expect(frames(layer({ effects }, 2), held, { minCommands: 2 })).toEqual([undefined, 'big']);
    expect(frames(layer({ effects }, 9), held, { minCommands: 250 })).toEqual([undefined, undefined]);
    expect(frames(layer({ effects }, 10), held, { minCommands: 250 })).toEqual([undefined, 'big']);
  });

  it('retains a layer carrying effects on the group that runs them, in either space', () => {
    const effects = [{ program: { id: 'fx', effect: true as const } }];
    expect(frames(layer({ effects }), [{ data: 1 }, { data: 1 }])).toEqual([undefined, 'big']);
    expect(frames(layer({ effects, space: 'screen' }), [{ data: 1 }, { data: 1 }])).toEqual([undefined, 'big']);
  });

  it('hands the renderer the cached array itself, so its identity names the pixels', () => {
    const l = layer();
    const cache: LayerCommandCache = new Map();
    const draw = () => drawLayers([l], 1, {}, undefined, VIEW, DIMS, cache, undefined, undefined, undefined, POLICY);
    const first = draw()[0] as GroupDrawCommand;
    const second = draw()[0] as GroupDrawCommand;
    expect(second.retain).toBe('big');
    expect(second.children).toBe(first.children);
  });
});
