import { describe, it, expect, vi } from 'vitest';
import { composeOrderedLayers, placeToolOverlays } from './layerOrder';
import type { RenderLayer } from '../../core/layers/render';
import type { CanvasLayers, LayerSlotValue, SceneSlotLayers } from './layerSlots';
import type { OverlayPosition } from '@weasel-js/routing';

function L(id: string): RenderLayer<unknown> {
  return { id, label: id, space: 'screen', draw: () => [] };
}

describe('composeOrderedLayers', () => {
  it('reserves generated scene anchor keys even before that scene layer exists', () => {
    expect(() => composeOrderedLayers({ 'scene:main': { layer: L('custom') } }, {})).toThrow(/"scene:main".*reserved/);
  });

  it('reserves split scene values for the dedicated scene input', () => {
    const split: SceneSlotLayers = { layers: [{ key: 'scene', layer: L('base') }] };
    // @ts-expect-error Only custom layer entries are allowed at custom keys.
    const invalid: CanvasLayers = { custom: split };
    expect(() => composeOrderedLayers(invalid, {})).toThrow(/custom layer entry/);
    expect(() => composeOrderedLayers({ scene: split }, {})).toThrow(/sceneLayers/);
  });

  it('throws on a custom with both after and before', () => {
    expect(() => composeOrderedLayers({ hud: { layer: L('hud'), after: 'grid', before: 'scene' } }, {}))
      .toThrow(/"hud" sets both after \("grid"\) and before \("scene"\)/);
  });

  it('rejects position options on a standard slot', () => {
    expect(() => composeOrderedLayers({ grid: { layer: L('grid'), after: 'scene' } }, {}))
      .toThrow(/"grid" has a fixed position/);
  });

  it('reads an empty anchor beside another as no anchor, as placement does', () => {
    const out = composeOrderedLayers({ hud: { layer: L('hud'), after: '', before: 'scene' } }, { grid: L('grid'), scene: L('scene') });
    expect(out.map((l) => l.id)).toEqual(['grid', 'hud', 'scene']);
  });

  it('throws on a value under a non-slot key that is no { layer } entry, and passes over null and undefined', () => {
    expect(() => composeOrderedLayers({ selectionOverly: { handles: { size: 12 } } }, {}))
      .toThrow(/"selectionOverly" is not a slot/);
    expect(composeOrderedLayers({ a: null, b: undefined }, { scene: L('scene') }).map((l) => l.id)).toEqual(['scene']);
  });

  it('emits standard slots in STANDARD_SLOTS order when no customs', () => {
    const out = composeOrderedLayers({}, { grid: L('grid'), scene: L('scene'), selectionOverlay: L('sel') });
    expect(out.map(l => l.id)).toEqual(['grid', 'scene', 'sel']);
  });

  it('puts a background beneath everything, including customs anchored before the scene and the grid', () => {
    const out = composeOrderedLayers(
      { curve: { layer: L('curve'), before: 'scene' } },
      { grid: L('grid'), scene: L('scene') },
      undefined,
      L('background'),
    );
    expect(out.map(l => l.id)).toEqual(['background', 'grid', 'curve', 'scene']);
  });

  it('split scene: emits per-scene-layer canvas layers in order at the scene slot', () => {
    const out = composeOrderedLayers(
      {},
      { grid: L('grid'), selectionOverlay: L('sel') },
      [
        { key: 'scene:zones', layer: L('scene:zones') },
        { key: 'scene:structures', layer: L('scene:structures') },
        { key: 'scene:plantings', layer: L('scene:plantings') },
      ],
    );
    expect(out.map(l => l.id)).toEqual([
      'grid', 'scene:zones', 'scene:structures', 'scene:plantings', 'sel',
    ]);
  });

  it('anchors after the whole scene when its base uses the slot key', () => {
    const out = composeOrderedLayers(
      { over: { layer: L('over'), after: 'scene' } },
      {},
      [{ key: 'scene', layer: L('base') }, { key: 'scene:ink', layer: L('ink') }],
    );
    expect(out.map((layer) => layer.id)).toEqual(['base', 'ink', 'over']);
  });

  it('split scene: a custom can anchor between two scene layers', () => {
    const out = composeOrderedLayers(
      { overlays: { layer: L('overlays'), before: 'scene:plantings' } },
      { grid: L('grid') },
      [
        { key: 'scene:structures', layer: L('scene:structures') },
        { key: 'scene:plantings', layer: L('scene:plantings') },
      ],
    );
    expect(out.map(l => l.id)).toEqual([
      'grid', 'scene:structures', 'overlays', 'scene:plantings',
    ]);
  });

  it('split scene: before/after "scene" brackets the whole scene group', () => {
    const out = composeOrderedLayers(
      {
        under: { layer: L('under'), before: 'scene' },
        over: { layer: L('over'), after: 'scene' },
      },
      {},
      [
        { key: 'scene:zones', layer: L('scene:zones') },
        { key: 'scene:plantings', layer: L('scene:plantings') },
      ],
    );
    expect(out.map(l => l.id)).toEqual(['under', 'scene:zones', 'scene:plantings', 'over']);
  });

  it('emits custom after a standard slot', () => {
    const out = composeOrderedLayers(
      { paraSky: { layer: L('paraSky'), after: 'scene' } },
      { scene: L('scene') },
    );
    expect(out.map(l => l.id)).toEqual(['scene', 'paraSky']);
  });

  it('emits custom before a standard slot', () => {
    const out = composeOrderedLayers(
      { underlay: { layer: L('underlay'), before: 'scene' } },
      { scene: L('scene') },
    );
    expect(out.map(l => l.id)).toEqual(['underlay', 'scene']);
  });

  it('two customs after the same anchor are emitted in insertion order', () => {
    const out = composeOrderedLayers(
      {
        a: { layer: L('a'), after: 'scene' },
        b: { layer: L('b'), after: 'scene' },
      },
      { scene: L('scene') },
    );
    expect(out.map(l => l.id)).toEqual(['scene', 'a', 'b']);
  });

  it('resolves a single-level chain (custom after custom)', () => {
    const out = composeOrderedLayers(
      {
        a: { layer: L('a'), after: 'scene' },
        b: { layer: L('b'), after: 'a' },
      },
      { scene: L('scene') },
    );
    expect(out.map(l => l.id)).toEqual(['scene', 'a', 'b']);
  });

  it('resolves a multi-level chain (the parallax case)', () => {
    const out = composeOrderedLayers(
      {
        sky:        { layer: L('sky'),        after: 'scene' },
        hills:      { layer: L('hills'),      after: 'sky' },
        ground:     { layer: L('ground'),     after: 'hills' },
        foreground: { layer: L('foreground'), after: 'ground' },
      },
      { scene: L('scene') },
    );
    expect(out.map(l => l.id)).toEqual(['scene', 'sky', 'hills', 'ground', 'foreground']);
  });

  it('chains before targets correctly (deepest emitted first)', () => {
    const out = composeOrderedLayers(
      {
        a: { layer: L('a'), before: 'scene' },
        b: { layer: L('b'), before: 'a' },
      },
      { scene: L('scene') },
    );
    expect(out.map(l => l.id)).toEqual(['b', 'a', 'scene']);
  });

  it('composes an after chain hanging off a before-anchored custom', () => {
    const out = composeOrderedLayers(
      {
        a: { layer: L('a'), before: 'scene' },
        b: { layer: L('b'), after: 'a' },
      },
      { scene: L('scene') },
    );
    expect(out.map(l => l.id)).toEqual(['a', 'b', 'scene']);
  });

  it('composes a before chain hanging off an after-anchored custom', () => {
    const out = composeOrderedLayers(
      {
        a: { layer: L('a'), after: 'scene' },
        b: { layer: L('b'), before: 'a' },
      },
      { scene: L('scene') },
    );
    expect(out.map(l => l.id)).toEqual(['scene', 'b', 'a']);
  });

  it('customs with no after/before go to tail', () => {
    const out = composeOrderedLayers(
      { tail: { layer: L('tail') } },
      { scene: L('scene') },
    );
    expect(out.map(l => l.id)).toEqual(['scene', 'tail']);
  });

  it('anchors a custom on a tail custom', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const out = composeOrderedLayers(
      {
        tail: { layer: L('tail') },
        over: { layer: L('over'), after: 'tail' },
        under: { layer: L('under'), before: 'tail' },
      },
      { scene: L('scene') },
    );
    expect(out.map(l => l.id)).toEqual(['scene', 'under', 'tail', 'over']);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('orphan refs go to tail with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const out = composeOrderedLayers(
      { orphan: { layer: L('orphan'), after: 'nowhere' } },
      { scene: L('scene') },
    );
    expect(out.map(l => l.id)).toEqual(['scene', 'orphan']);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('breaks cycles without infinite looping', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const out = composeOrderedLayers(
      {
        a: { layer: L('a'), after: 'b' },
        b: { layer: L('b'), after: 'a' },
      },
      { scene: L('scene') },
    );
    // Both layers must appear exactly once, scene present, no hang.
    const ids = out.map(l => l.id);
    expect(ids).toContain('scene');
    expect(ids.filter(id => id === 'a')).toHaveLength(1);
    expect(ids.filter(id => id === 'b')).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('cycle'));
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('dangling'));
    warn.mockRestore();
  });

  it('names the unresolved anchor for a layer chained onto a dangling one', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    composeOrderedLayers(
      {
        a: { layer: L('a'), after: 'b' },
        b: { layer: L('b'), after: 'nowhere' },
      },
      { scene: L('scene') },
    );
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('cycle'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('dangling reference "nowhere"'));
    warn.mockRestore();
  });

  // Found by the property tests: each layer's warning named its own anchor, defined or not.
  it('names, for every layer on a dangling chain, the key the chain ends on', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    composeOrderedLayers(
      { k0: { layer: L('k0'), before: 'constructor' }, constructor: { layer: L('constructor'), after: 'scene:s1' } },
      {},
    );
    expect(warn.mock.calls.map(([m]) => m)).toEqual([
      expect.stringContaining('dangling reference "scene:s1" from custom layer "k0"'),
      expect.stringContaining('dangling reference "scene:s1" from custom layer "constructor"'),
    ]);
    warn.mockRestore();
  });

  it('keeps a custom anchored to a dangling one beside it at the tail', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const out = composeOrderedLayers(
      {
        b: { layer: L('b'), after: 'a' },
        c: { layer: L('c'), before: 'a' },
        a: { layer: L('a'), after: 'missing' },
      },
      { scene: L('scene') },
    );
    expect(out.map(l => l.id)).toEqual(['scene', 'c', 'a', 'b']);
    expect(warn).toHaveBeenCalledTimes(3);
    warn.mockRestore();
  });

  it('reports a cycle for a layer anchored onto one it is not part of', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    composeOrderedLayers(
      { a: { layer: L('a'), after: 'b' }, b: { layer: L('b'), after: 'c' }, c: { layer: L('c'), after: 'b' } },
      { scene: L('scene') },
    );
    expect(warn).toHaveBeenCalledTimes(3);
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('dangling'));
    warn.mockRestore();
  });

  it('emits cellHighlight between grid and scene when present', () => {
    const out = composeOrderedLayers(
      {},
      {
        grid: L('grid'),
        cellHighlight: L('cellHighlight'),
        scene: L('scene'),
        selectionOverlay: L('sel'),
      },
    );
    expect(out.map(l => l.id)).toEqual(['grid', 'cellHighlight', 'scene', 'sel']);
  });

  it('skips entries that are not custom layer entries (null, standard slot configs)', () => {
    // The Canvas's layersMap may include null entries and slot configs.
    // composeOrderedLayers should ignore anything that isn't `{ layer, ... }`.
    const out = composeOrderedLayers(
      {
        scene: { drawOne: () => [] } as unknown as LayerSlotValue<any, any>,
        nothing: null as unknown as LayerSlotValue<any, any>,
        real: { layer: L('real'), after: 'scene' },
      } as any,
      { scene: L('scene') },
    );
    expect(out.map(l => l.id)).toEqual(['scene', 'real']);
  });
});

describe('placeToolOverlays', () => {
  const sel = L('sel');
  const overlaysOf = (m: Record<string, string[]>) => (p: OverlayPosition) =>
    (m[p] ?? []).map(L);

  it('anchors before/after on the selection layer and appends top', () => {
    const ordered = [L('scene'), sel, L('decoration')];
    const out = placeToolOverlays(ordered, sel, overlaysOf({
      'before-selection': ['b'],
      'after-selection': ['a'],
      top: ['t'],
    }));
    expect(out.map((l) => l.id)).toEqual(['scene', 'b', 'sel', 'a', 'decoration', 't']);
  });

  it('falls back to the tail when no selection layer is in the stack', () => {
    const out = placeToolOverlays([L('scene')], undefined, overlaysOf({
      'before-selection': ['b'],
      'after-selection': ['a'],
      top: ['t'],
    }));
    expect(out.map((l) => l.id)).toEqual(['scene', 'b', 'a', 't']);
  });

  it('falls back to the tail when the selection layer is not in the stack', () => {
    const out = placeToolOverlays([L('scene')], sel, overlaysOf({ 'before-selection': ['b'] }));
    expect(out.map((l) => l.id)).toEqual(['scene', 'b']);
  });
});
