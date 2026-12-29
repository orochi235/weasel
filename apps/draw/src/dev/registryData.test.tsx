import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Icon } from '@weasel-js/ui/components/Icon';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import type { IconRef } from '@weasel-js/icons';
import { collectIcons, collectBundles, countForEntry, collectExports, collectPropertiesTrait, collectOpFactories, collectOpKinds, collectShapeTrait, opFactoryNameFor } from './registryData';
import type { ActionEntry, ToolEntry } from './registryEntries';
import { icon } from '../icons.gen';
import { flattenActionBindings } from './detail/GestureDetail';
import * as Weasel from '@weasel-js/core';
import { defaultNodeProperties, type NodePropertiesEntry } from '@weasel-js/core';
import { FEATURE_NAMES } from '@weasel-js/editing';
import { DRAW_PRESETS } from './drawPresets';

describe('registryData static collectors', () => {
  it('collectIcons lists every draw glyph alongside the actions\' glyphs', () => {
    const icons = collectIcons([]);
    const byId = new Map(icons.map((i) => [i.id, i]));
    expect(byId.get('draw:settings')?.source).toBe('app');
    for (const i of icons) {
      expect(i.kind).toBe('icon');
      expect(i.ref).toBe(i.id);
    }
  });

  it('collectIcons reads action glyphs off the actions, once each, under their names', () => {
    const entry = (id: string, items: { key: string; icon?: IconRef }[]): ActionEntry => ({
      kind: 'action', id, label: id, items: items.map((i) => ({ ...i, label: i.key })),
    });
    const icons = collectIcons([
      entry('undo', [{ key: 'undo', icon: icon('core:undo') }]),
      entry('flip', [
        { key: 'flip:x', icon: icon('editing:flipX') },
        { key: 'flip:y', icon: icon('editing:flipY') },
      ]),
      entry('app.thing', [{ key: 'app.thing', icon: icon('editing:flipY') }]),
      entry('app.bare', [{ key: 'app.bare' }]),
    ]).filter((i) => i.source === 'action');
    expect(icons.map((i) => i.id)).toEqual(['core:undo', 'editing:flipX', 'editing:flipY']);
    expect(icons[2]?.actions).toEqual(['flip:y', 'app.thing']);
  });

  it("collectIcons lists a draw glyph an action draws once, as the action's", () => {
    const icons = collectIcons([{
      kind: 'action', id: 'draw.settings', label: 'Settings',
      items: [{ key: 'draw.settings', label: 'Settings', icon: icon('settings') }],
    }]);
    const settings = icons.filter((i) => i.id === icon('settings'));
    expect(settings).toHaveLength(1);
    expect(settings[0]).toMatchObject({ source: 'action', actions: ['draw.settings'] });
    expect(new Set(icons.map((i) => i.id)).size).toBe(icons.length);
  });

  it('collectBundles lists every preset draw mounts, each with the tools its includes mount', () => {
    const bundles = collectBundles();
    expect(bundles.map((b) => b.id)).toEqual(DRAW_PRESETS.map((d) => d.id));
    expect(bundles.map((b) => b.id)).toEqual(expect.arrayContaining([...FEATURE_NAMES, 'pathTools', 'text']));
    const draw = bundles.find((b) => b.id === 'draw')!;
    expect([...draw.tools].sort()).toEqual(['hand', 'lasso', 'select']);
    expect(draw.atom).toBe(false);
    expect(bundles.find((b) => b.id === 'resize')!.atom).toBe(true);
    expect(bundles.find((b) => b.id === 'tools:shape')!.tools).toContain('rect');
  });

  it('collectOpKinds lists every op kind registered with the kit', () => {
    const listed = collectOpKinds().map((o) => o.id).sort();
    expect(listed).toEqual(Weasel.defaultOpRegistry.entries().map((e) => e.key).sort());
  });

  it('collectOpFactories names a real factory export for every registered op kind', () => {
    const ids = collectOpFactories().map((f) => f.id).sort();
    const expected = Weasel.defaultOpRegistry.entries().map((e) => opFactoryNameFor(e.key)).sort();
    expect(ids).toEqual(expected);
  });

  it('collectOpFactories returns the op factories @weasel-js/core/ops names', () => {
    const factories = collectOpFactories();
    const ids = factories.map((o) => o.id);
    expect(ids).toContain('insert');
    expect(ids).toContain('delete');
    expect(ids).toContain('setPose');
  });

  it('collectExports lists every core entry point with the names the barrel ships', () => {
    const byId = new Map(collectExports().map((e) => [e.id, e]));
    expect(byId.get('.')?.label).toBe('@weasel-js/core');
    expect(byId.get('./ops')?.names.insert).toBe('function');
    expect(byId.get('./math')?.label).toBe('@weasel-js/core/math');
  });

  it('collectShapeTrait returns the built-in shape kind ids', () => {
    const kinds = collectShapeTrait();
    const ids = kinds.map((k) => k.id);
    expect(ids).toContain('rect');
    expect(ids).toContain('ellipse');
    expect(ids).toContain('polygon');
    for (const k of kinds) {
      expect(k.kind).toBe('shapeKind');
    }
  });
});

describe('collectShapeTrait — authoring tool', () => {
  it("carries the tool's hook name and declared icon, and nothing for a kind no tool authors", () => {
    const glyph = 'rect-glyph';
    const rect = { kind: 'tool', id: 'rect', hookName: 'useRectTool', presentation: { icon: glyph } } as unknown as ToolEntry;
    const byId = new Map(collectShapeTrait([rect]).map((k) => [k.id, k]));
    expect(byId.get('rect')).toMatchObject({ hookName: 'useRectTool', icon: glyph });
    expect(byId.get('ellipse')?.icon).toBeUndefined();
  });

  it('gives image, which has no auto-mounted tool, the core image glyph its kind declares', () => {
    const image = collectShapeTrait().find((k) => k.id === 'image');
    expect(image).toBeDefined();
    const { container } = render(<>{image?.icon}</>, { wrapper: withIcons });
    const expected = render(<Icon name={icon('core:image')} size={16} />, { wrapper: withIcons }).container;
    expect(container.querySelector('svg')).not.toBeNull();
    expect(container.innerHTML).toBe(expected.innerHTML);
  });
});

describe('collectShapeTrait — trait tag', () => {
  it('tags every entry with trait: shape', () => {
    const entries = collectShapeTrait();
    for (const entry of entries) {
      expect(entry.trait).toBe('shape');
    }
  });
});

describe('collectPropertiesTrait', () => {
  it("returns every default kind and draw's presets' own, tagged with trait: properties, when no live registry is supplied", () => {
    const entries = collectPropertiesTrait();
    expect(entries.map((e) => e.id)).toEqual(expect.arrayContaining([...defaultNodeProperties.map((e) => e.name), 'text']));
    for (const entry of entries) {
      expect(entry.kind).toBe('propertiesKind');
      expect(entry.trait).toBe('properties');
      expect(Array.isArray(entry.leafPaths)).toBe(true);
    }
  });

  it('flattens the rect kind\'s groups and object leaves into its exact dotted leaf paths', () => {
    const entries = collectPropertiesTrait();
    const rect = entries.find((e) => e.id === 'rect');
    expect(rect).toBeDefined();
    // `data.stroke` is one object leaf, so what it exposes is its fields —
    // the leaf itself is the container, and the pane lists what is editable.
    expect(rect!.leafPaths).toEqual([
      'pose.x', 'pose.y', 'pose.width', 'pose.height', 'pose.rotation', 'pose.transform',
      'data.fill.paint',
      'data.stroke.width', 'data.stroke.paint', 'data.stroke.cap',
      'data.stroke.join', 'data.stroke.align', 'data.stroke.dash',
      'data.stroke.nib', 'data.stroke.nib.angle', 'data.stroke.nib.ratio',
      'data.stroke.markerStart', 'data.stroke.markerMid', 'data.stroke.markerEnd',
      'data.stroke.trim.start', 'data.stroke.trim.end', 'data.stroke.trim.pace',
    ]);
  });

  it('gives the text kind every base shape leaf glyphs can draw, plus the text-only ones', () => {
    const entries = collectPropertiesTrait();
    const rect = entries.find((e) => e.id === 'rect')!;
    const text = entries.find((e) => e.id === 'text')!;
    expect(text).toBeDefined();
    // The text schema is the shape schema with its text groups interleaved, so
    // every base leaf but the trim and marker ones, which glyph strokes do not
    // draw, must survive in relative order — a count would only tell
    // us the total changed, not whether `text` still carries pose and
    // appearance. Not a prefix: `Content` sits between Layout and Appearance.
    const notOnGlyphs = [
      'data.stroke.markerStart', 'data.stroke.markerMid', 'data.stroke.markerEnd',
      'data.stroke.trim.start', 'data.stroke.trim.end', 'data.stroke.trim.pace',
    ];
    expect(rect.leafPaths).toEqual(expect.arrayContaining(notOnGlyphs));
    expect(text.leafPaths.filter((p) => rect.leafPaths.includes(p)))
      .toEqual(rect.leafPaths.filter((p) => !notOnGlyphs.includes(p)));
    expect(text.leafPaths.length).toBeGreaterThan(rect.leafPaths.length);
    // The text-only leaves, one per nesting level of the Text group, so a
    // group that stops being flattened is caught.
    expect(text.leafPaths).toContain('data.text');
    expect(text.leafPaths).toContain('data.style.fontSize');
    expect(text.leafPaths).toContain('data.style.align');
  });

  it('flattens nested groups to distinct leaf paths', () => {
    // `collectPropertiesTrait` flattens on the child *key*, discarding which
    // group a leaf came from, so the same key under two groups collapses to
    // two identical paths — one control editing another's field. Nothing in
    // the schema type prevents it, so assert it here. This is what the old
    // exact-count assertion on the text kind was standing in for.
    for (const entry of collectPropertiesTrait()) {
      expect(new Set(entry.leafPaths).size).toBe(entry.leafPaths.length);
    }
  });

  it('uses a supplied live registry instead of the defaults', () => {
    const custom: NodePropertiesEntry = {
      name: 'stamp',
      schema: { name: 'Sticky', members: {} },
    };
    const entries = collectPropertiesTrait([custom]);
    expect(entries.length).toBe(1);
    expect(entries[0].id).toBe('stamp');
    expect(entries[0].leafPaths).toEqual([]);
  });
});

describe('countForEntry for a gesture', () => {
  it('counts the action bindings the gesture page lists, whatever form each defaultBinding takes', () => {
    const actions: ActionEntry[] = [
      { kind: 'action', id: 'a', label: 'a', defaultBinding: { kind: 'key', key: 'a' } },
      { kind: 'action', id: 'b', label: 'b', defaultBinding: [{ spec: { kind: 'key', key: 'b' }, opts: { id: 'b' } }, { kind: 'click' }] },
      { kind: 'action', id: 'c', label: 'c' },
    ];
    const listed = flattenActionBindings(actions).filter((r) => r.specKind === 'key');
    expect(listed).toHaveLength(2);
    expect(countForEntry({ kind: 'gesture', id: 'key', label: 'key' }, [], actions)).toBe(listed.length);
    expect(countForEntry({ kind: 'gesture', id: 'click', label: 'click' }, [], actions)).toBe(1);
  });
});
