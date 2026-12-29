import { describe, it, expect, vi, afterEach } from 'vitest';
import { resolveFeatures, type FeaturePreset } from './features';
import { viewPreset } from './presets';
import { BUILTIN_TOOL_IDS } from './props';
import { resolveToolRegistry, type BuiltinTools } from './toolRegistry';
import type { Tool } from 'tools/overlayBinding';
import { toolSet, withoutTools } from '@weasel-js/routing';

const tool = (id: string): Tool => ({ id, eligibility: { focus: true } }) as Tool;
const builtins = Object.fromEntries(BUILTIN_TOOL_IDS.map((id) => [id, tool(id)])) as BuiltinTools;
/** What a package's `build` offers by id, in its order. */
const OFFERED_IDS = ['select', 'lasso', 'rect', 'ellipse', 'star'];
const offered = Object.fromEntries(OFFERED_IDS.map((id) => [id, tool(id)]));
const SHAPES = toolSet('shape', ['rect', 'ellipse', 'star']);
const selectPreset: FeaturePreset = { id: 'select', tools: ['select', 'lasso'] };
const NONE = resolveFeatures([]);
const args = { builtins, offered, enabled: NONE, patch: null };

afterEach(() => { vi.restoreAllMocks(); });

describe('resolveToolRegistry', () => {
  it('mounts a patch tool whose id names an Object.prototype member as its own entry', () => {
    const registry = resolveToolRegistry({ ...args, patch: Object.fromEntries([['__proto__', tool('__proto__')], ['toString', tool('toString')]]) });
    expect(Object.getPrototypeOf(registry)).toBe(Object.prototype);
    expect(Object.keys(registry)).toEqual(['__proto__', 'toString']);
  });

  it('mounts an offered tool `defaultTools` names, after core\'s own, in the order it is offered', () => {
    const registry = resolveToolRegistry({ ...args, defaultTools: ['star', 'rect', 'hand'] });
    expect(Object.keys(registry)).toEqual(['hand', 'rect', 'star']);
    expect(registry.rect).toBe(offered.rect);
  });

  it('mounts an offered tool the patch asks for by `true` without it being in defaultTools', () => {
    const registry = resolveToolRegistry({ ...args, patch: { rect: true, ellipse: true } });
    expect(Object.keys(registry)).toEqual(['rect', 'ellipse']);
  });

  it('mounts nothing offered that nothing names', () => {
    expect(resolveToolRegistry(args)).toEqual({});
  });

  it('mounts the tools a set names, and a set less some of them', () => {
    const shapes = resolveToolRegistry({ ...args, defaultTools: [SHAPES, 'hand'] });
    expect(Object.keys(shapes)).toEqual(['hand', 'rect', 'ellipse', 'star']);
    const cut = resolveToolRegistry({ ...args, defaultTools: [withoutTools(SHAPES, 'ellipse')] });
    expect(Object.keys(cut)).toEqual(['rect', 'star']);
  });

  it('mounts the tools a preset names by set', () => {
    const enabled = resolveFeatures([{ id: 'mine', tools: [SHAPES] }]);
    expect(Object.keys(resolveToolRegistry({ ...args, enabled }))).toEqual(['rect', 'ellipse', 'star']);
  });

  it('mounts no id nothing offers, though a preset names it', () => {
    const enabled = resolveFeatures([{ id: 'mine', tools: [SHAPES] }]);
    expect(Object.keys(resolveToolRegistry({ builtins, enabled, patch: null }))).toEqual([]);
  });

  it('lets an offered tool stand in for one of core\'s own', () => {
    const hand = tool('hand');
    const registry = resolveToolRegistry({ ...args, offered: { ...offered, hand }, enabled: resolveFeatures([viewPreset]) });
    expect(Object.keys(registry)).toEqual(['hand']);
    expect(registry.hand).toBe(hand);
  });

  it('brings the tools a preset names and the hand with view', () => {
    expect(Object.keys(resolveToolRegistry({ ...args, enabled: resolveFeatures([selectPreset]) }))).toEqual(['select', 'lasso']);
    expect(Object.keys(resolveToolRegistry({ ...args, enabled: resolveFeatures([viewPreset]) }))).toEqual(['hand']);
  });

  it("mounts a preset's own tool after the offered ones, and a patch's false drops it", () => {
    const own = tool('own');
    const enabled = resolveFeatures([selectPreset, { id: 'mine', tools: ['hand', own] }]);
    expect(Object.keys(resolveToolRegistry({ ...args, enabled }))).toEqual(['hand', 'select', 'lasso', 'own']);
    expect(Object.keys(resolveToolRegistry({ ...args, enabled, patch: { own: false } }))).toEqual(['hand', 'select', 'lasso']);
  });

  it("mounts a preset's own tool asked for by `true` in preset order, whether or not a build offers it", () => {
    const own = tool('own');
    const enabled = resolveFeatures([selectPreset, { id: 'mine', tools: ['hand', own] }]);
    const order = (o: Record<string, Tool>) => Object.keys(resolveToolRegistry({ ...args, offered: o, enabled, patch: { own: true } }));
    expect(order({ own: tool('own'), ...offered })).toEqual(['hand', 'select', 'lasso', 'own']);
    expect(order(offered)).toEqual(['hand', 'select', 'lasso', 'own']);
  });

  it('drops a requested tool the patch sets to false', () => {
    const registry = resolveToolRegistry({ ...args, defaultTools: OFFERED_IDS, patch: { star: false, notMounted: false } });
    expect(Object.keys(registry)).toEqual(OFFERED_IDS.filter((id) => id !== 'star'));
  });

  it('replaces a mounted tool where it stands, and says so', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const mine = tool('star');
    const registry = resolveToolRegistry({ ...args, defaultTools: OFFERED_IDS, patch: { star: mine }, dev: true });
    expect(Object.keys(registry)).toEqual(OFFERED_IDS);
    expect(registry.star).toBe(mine);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('overrides bundled "star"'));
  });

  it('replaces a tool a preset implies where it stands, silently', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const hand = tool('hand');
    const own = tool('own');
    const mine = tool('own');
    const enabled = resolveFeatures([selectPreset, viewPreset, { id: 'mine', tools: [own] }]);
    const registry = resolveToolRegistry({ ...args, defaultTools: ['rect'], enabled, patch: { hand, own: mine }, dev: true });
    expect(Object.keys(registry)).toEqual(['hand', 'select', 'lasso', 'rect', 'own']);
    expect(registry.hand).toBe(hand);
    expect(registry.own).toBe(mine);
    expect(warn).not.toHaveBeenCalled();
  });

  it('still says so when a preset implies a tool defaultTools also asks for', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    resolveToolRegistry({ ...args, defaultTools: ['hand'], enabled: resolveFeatures([viewPreset]), patch: { hand: tool('hand') }, dev: true });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('overrides bundled "hand"'));
  });

  it('appends a tool under an unmounted id after the rest, in patch order, silently', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const a = tool('a');
    const pen = tool('pen');
    const registry = resolveToolRegistry({ ...args, defaultTools: ['rect'], enabled: resolveFeatures([selectPreset]), patch: { a, pen }, dev: true });
    expect(Object.keys(registry)).toEqual(['select', 'lasso', 'rect', 'a', 'pen']);
    expect(registry.pen).toBe(pen);
    expect(warn).not.toHaveBeenCalled();
  });

  it("takes `true` on a preset's own tool quietly, and mounts it", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const enabled = resolveFeatures([{ id: 'mine', tools: [tool('own')] }]);
    expect(Object.keys(resolveToolRegistry({ ...args, enabled, patch: { own: true }, dev: true }))).toEqual(['own']);
    expect(warn).not.toHaveBeenCalled();
  });

  it('ignores `true` on an id nothing offers, and says so', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const registry = resolveToolRegistry({ ...args, patch: { nope: true, toString: true }, dev: true });
    expect(registry).toEqual({});
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('tools.nope=true'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('tools.toString=true'));
  });

  it('keeps a preset tool with a selection binding and an unavailable insert binding', () => {
    const own = { ...tool('own'), bindings: [
      { spec: { kind: 'drag' }, actionId: 'insert', opts: { params: { kind: 'widget' } } },
      { spec: { kind: 'click' }, actionId: 'select' },
    ] } as Tool;
    const enabled = resolveFeatures([{ id: 'mine', tools: [own] }]);
    expect(resolveToolRegistry({ ...args, enabled, insertBuilds: () => false }).own).toBe(own);
  });

  it.each([
    ['its own', 'engaged', []],
    ['its own, as an atom', [{ channel: '&', phase: 'engaged' }], []],
    ['any', [{ channel: '*', phase: 'engaged' }], ['own']],
  ] as const)('weighs a binding that fires only during %s gesture beside an unavailable insert', (_name, phase, kept) => {
    const own = { ...tool('own'), bindings: [
      { spec: { kind: 'drag' }, actionId: 'insert', opts: { params: { kind: 'widget' } } },
      { spec: { kind: 'wheel', phase }, actionId: 'adjust' },
    ] } as Tool;
    const enabled = resolveFeatures([{ id: 'mine', tools: [own] }]);
    expect(Object.keys(resolveToolRegistry({ ...args, enabled, insertBuilds: () => false }))).toEqual(kept);
  });

  it("leaves out a preset's own tool that inserts nothing, though defaultTools names it", () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const own = { ...tool('own'), bindings: [{ spec: { kind: 'drag' }, actionId: 'insert', opts: { params: { kind: 'widget' } } }] } as Tool;
    const enabled = resolveFeatures([{ id: 'mine', tools: [own] }]);
    const registry = resolveToolRegistry({ ...args, offered: { ...offered, own }, enabled, defaultTools: ['own'], insertBuilds: () => false });
    expect(Object.keys(registry)).toEqual([]);
  });

  it("mounts a patch tool in place of a preset's own tool that inserts nothing, with no warning", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const own = { ...tool('own'), bindings: [{ spec: { kind: 'drag' }, actionId: 'insert', opts: { params: { kind: 'widget' } } }] } as Tool;
    const mine = tool('own');
    const enabled = resolveFeatures([{ id: 'mine', tools: [own, tool('after')] }]);
    const registry = resolveToolRegistry({ ...args, enabled, patch: { extra: tool('extra'), own: mine }, insertBuilds: () => false, dev: true });
    expect(Object.keys(registry)).toEqual(['own', 'after', 'extra']);
    expect(registry.own).toBe(mine);
    expect(warn).not.toHaveBeenCalled();
  });

  it('says each patch warning once to a caller that keeps what it has said', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const warned = new Set<string>();
    const patch = { nope: true as const, star: tool('star') };
    resolveToolRegistry({ ...args, defaultTools: OFFERED_IDS, patch, dev: true, warned });
    resolveToolRegistry({ ...args, defaultTools: OFFERED_IDS, patch: { ...patch }, dev: true, warned });
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("says once that a preset's own tool is left out, for a tool rebuilt on every render", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const warned = new Set<string>();
    const own = () => ({ ...tool('own'), bindings: [{ spec: { kind: 'drag' }, actionId: 'insert', opts: { params: { kind: 'widget' } } }] } as Tool);
    resolveToolRegistry({ ...args, enabled: resolveFeatures([{ id: 'mine', tools: [own()] }]), insertBuilds: () => false, dev: true, warned });
    resolveToolRegistry({ ...args, enabled: resolveFeatures([{ id: 'mine', tools: [own()] }]), insertBuilds: () => false, dev: true, warned });
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("mounts a caller's patch tool at a preset's own id unchecked, as at any other id", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const inserting = (id: string) => ({ ...tool(id), bindings: [{ spec: { kind: 'drag' }, actionId: 'insert', opts: { params: { kind: 'card' } } }] } as Tool);
    const mine = inserting('own');
    const enabled = resolveFeatures([{ id: 'mine', tools: [inserting('own'), tool('after')] }]);
    const registry = resolveToolRegistry({ ...args, enabled, patch: { own: mine, elsewhere: inserting('elsewhere') }, insertBuilds: () => false, dev: true });
    expect(Object.keys(registry)).toEqual(['own', 'after', 'elsewhere']);
    expect(registry.own).toBe(mine);
    expect(warn).not.toHaveBeenCalled();
  });

  it('stays quiet outside dev', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    resolveToolRegistry({ ...args, defaultTools: OFFERED_IDS, patch: { nope: true, star: tool('star') }, dev: false });
    expect(warn).not.toHaveBeenCalled();
  });
});
