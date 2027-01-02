import { describe, expect, it } from 'vitest';
import type { PrefGroup, PrefSection } from './groups';
import { prefValueAt } from './helpers';
import type { PrefLeaf } from './schema';
import { applyPrefConditions, applyPrefEntryConditions, prefJudge, prefStatusAt } from './status';

const bool = (name: string, extra: Partial<PrefLeaf> = {}): PrefLeaf =>
  ({ kind: 'boolean', name, description: '', default: false, ...extra }) as PrefLeaf;
const num = (name: string, extra: Partial<PrefLeaf> = {}): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 0, ...extra }) as PrefLeaf;

const over = (values: unknown) => prefJudge({ name: '', children: {} }, (path) => prefValueAt(values, path));

const effects: PrefGroup = {
  name: 'Effects',
  children: {
    on: bool('Effects on'),
    shadow: {
      name: 'Shadow',
      as: 'panel',
      enableIf: { all: [{ path: 'shadow.on' }, { path: 'shadow.inner.on' }] },
      children: {
        on: bool('Shadow on', { heading: true }),
        blur: num('Blur'),
        inner: { name: 'Inner', children: { on: bool('Inner on') } },
      },
    },
    glow: {
      name: 'Glow',
      enableIf: { path: 'on' },
      children: { on: bool('Glow on', { heading: true }) },
    },
  },
};

describe("a node's enableIf and the leaves it reads", () => {
  const off = over({ on: true, shadow: { on: false, inner: { on: true } }, glow: { on: true } });

  it('disables everything in the group but the leaf directly in it that the condition reads', () => {
    const { disabled } = applyPrefConditions(effects, off);
    expect([...disabled].sort()).toEqual(['shadow', 'shadow.blur']);
    expect(prefStatusAt(effects, 'shadow.on', off).enabled).toBe(true);
    expect(prefStatusAt(effects, 'shadow.blur', off).enabled).toBe(false);
  });

  it('spares a switch in a group nested in it, and the group on the way, and leaves the rest of that group disabled', () => {
    expect(prefStatusAt(effects, 'shadow.inner.on', off).enabled).toBe(true);
    expect(prefStatusAt(effects, 'shadow.inner', off).enabled).toBe(true);
    const more: PrefGroup = {
      name: '',
      children: {
        g: {
          name: 'G',
          enableIf: { path: 'g.advanced.on' },
          children: { size: num('Size'), advanced: { name: 'Advanced', children: { on: bool('On'), depth: num('Depth') } } },
        },
      },
    };
    const holds = over({ g: { advanced: { on: false } } });
    expect([...applyPrefConditions(more, holds).disabled].sort()).toEqual(['g', 'g.advanced.depth', 'g.size']);
    expect(prefStatusAt(more, 'g.advanced.on', holds).enabled).toBe(true);
    expect(prefStatusAt(more, 'g.advanced', holds).enabled).toBe(true);
    expect(prefStatusAt(more, 'g.advanced.depth', holds).enabled).toBe(false);
  });

  it('spares only the way: one the condition does not read, and one under a failed group above stay disabled', () => {
    const allOff = over({ on: false, glow: { on: true } });
    expect(applyPrefConditions(effects, allOff).disabled.has('glow.on')).toBe(true);
    const outer: PrefGroup = { name: 'Root', enableIf: { path: 'never' }, children: { effects } };
    const judge = over({ effects: { on: true } });
    expect(prefStatusAt(outer, 'effects.shadow.on', judge).enabled).toBe(false);
    expect(applyPrefConditions(outer, judge).disabled.has('effects.shadow.on')).toBe(true);
  });

  it('keeps a hidden group hidden', () => {
    const hidden: PrefGroup = { ...effects, children: { ...effects.children, glow: { ...(effects.children.glow as PrefGroup), showIf: { path: 'never' } } } };
    expect(prefStatusAt(hidden, 'glow.on', over({})).shown).toBe(false);
  });

  it('holds for a section, and for a leaf with fields', () => {
    const section: PrefSection = {
      name: 'Root',
      members: {
        look: { name: 'Look', enableIf: { path: 'lit' }, members: { lit: bool('Lit', { heading: true }), gain: num('Gain') } },
      },
    };
    const dark = over({ lit: false });
    expect([...applyPrefConditions(section, dark).disabled].sort()).toEqual(['#look', 'gain']);
    expect(prefStatusAt(section, 'lit', dark).enabled).toBe(true);

    const object: PrefGroup = {
      name: 'Root',
      children: {
        stroke: { kind: 'object', name: 'Stroke', description: '', default: {}, enableIf: { path: 'stroke.on' }, children: { on: bool('On'), width: num('Width') } } as PrefLeaf,
      },
    };
    const bare = over({ stroke: { on: false } });
    expect([...applyPrefConditions(object, bare).disabled].sort()).toEqual(['stroke', 'stroke.width']);
    expect(prefStatusAt(object, 'stroke.on', bare).enabled).toBe(true);
  });
});

describe('a switch under a section', () => {
  it('is spared as if it sat directly in the object leaf the section is in', () => {
    const schema: PrefGroup = {
      name: '',
      children: {
        stroke: {
          kind: 'object', name: 'Stroke', description: '', default: {}, enableIf: { path: 'stroke.on' },
          children: { edge: { name: 'Edge', members: { on: bool('On'), width: num('Width') } } },
        } as PrefLeaf,
      },
    };
    const bare = over({ stroke: { on: false } });
    expect([...applyPrefConditions(schema, bare).disabled].sort()).toEqual(['stroke', 'stroke.width']);
    expect(prefStatusAt(schema, 'stroke.on', bare).enabled).toBe(true);
    expect(prefStatusAt(schema, 'stroke.width', bare).enabled).toBe(false);
  });

  it('is spared through a nested section by the section that reads it', () => {
    const section: PrefSection = {
      name: 'Root',
      members: {
        look: { name: 'Look', enableIf: { path: 'lit' }, members: { more: { name: 'More', members: { lit: bool('Lit'), gain: num('Gain') } } } },
      },
    };
    const dark = over({ lit: false });
    expect([...applyPrefConditions(section, dark).disabled].sort()).toEqual(['#look', 'gain']);
    expect(prefStatusAt(section, 'lit', dark).enabled).toBe(true);
    expect(prefStatusAt(section, 'gain', dark).enabled).toBe(false);
  });
});

describe("an item's enableIf that reads the entry, and the field it reads", () => {
  const obj = (name: string, children: Record<string, PrefLeaf>, extra: Partial<PrefLeaf> = {}): PrefLeaf =>
    ({ kind: 'object', name, description: '', default: {}, children, ...extra }) as PrefLeaf;
  const phase = obj('Phase', {
    on: bool('On'),
    gain: num('Gain'),
    sub: obj('Sub', { on: bool('Sub on'), size: num('Size') }, { enableIf: { from: 'item', path: 'sub.on' } }),
  }, { enableIf: { from: 'item', path: 'on' } });
  const schema: PrefGroup = { name: '', children: { phases: { kind: 'list', name: 'Phases', description: '', default: [], item: phase } as PrefLeaf } };
  const entry = (value: unknown) =>
    applyPrefEntryConditions(phase, 'phases.2', prefJudge(schema, () => undefined, { item: phase, value }));

  it('spares the field the item reads, by its path in the entry', () => {
    const { disabled } = entry({ on: false, sub: { on: true } });
    expect(disabled.has('phases.2')).toBe(true);
    expect(disabled.has('phases.2.gain')).toBe(true);
    expect(disabled.has('phases.2.on')).toBe(false);
  });

  it('spares a field deeper in the entry only for the owner directly above it', () => {
    expect([...entry({ on: true, sub: { on: false } }).disabled].sort()).toEqual(['phases.2.sub', 'phases.2.sub.size']);
    expect(entry({ on: false, sub: { on: true } }).disabled.has('phases.2.sub.on')).toBe(true);
  });
});

describe("an item's enableIf that reads one entry from the root", () => {
  const item = {
    kind: 'object', name: 'Row', description: '', default: {}, enableIf: { path: 'rows.0.on' },
    children: { on: bool('On'), size: num('Size') },
  } as PrefLeaf;
  const schema: PrefGroup = { name: '', children: { rows: { kind: 'list', name: 'Rows', description: '', default: [], item } as PrefLeaf } };
  const holds = over({ rows: [{ on: false }, { on: true }] });

  it('leaves the switch live in every entry of the schema pass, and in only that entry at a point', () => {
    expect([...applyPrefConditions(schema, holds).disabled].sort()).toEqual(['rows.*', 'rows.*.size']);
    expect(prefStatusAt(schema, 'rows.0.on', holds).enabled).toBe(true);
    expect(prefStatusAt(schema, 'rows.1.on', holds).enabled).toBe(false);
    expect(prefStatusAt(schema, 'rows.0.size', holds).enabled).toBe(false);
  });
});

describe("a group's switch inside one entry of a list", () => {
  const item = { kind: 'object', name: 'Row', description: '', default: {}, children: { on: bool('On'), size: num('Size') } } as PrefLeaf;
  const schema: PrefGroup = {
    name: '',
    children: {
      g: {
        name: 'G',
        enableIf: { path: 'g.rows.0.on' },
        children: { rows: { kind: 'list', name: 'Rows', description: '', default: [], item } as PrefLeaf, other: num('Other') },
      },
    },
  };
  const holds = over({ g: { rows: [{ on: false }, { on: true }] } });

  it('spares only the way to the switch, and leaves every other field of the item disabled', () => {
    expect([...applyPrefConditions(schema, holds).disabled].sort()).toEqual(['g', 'g.other', 'g.rows.*.size']);
    expect(prefStatusAt(schema, 'g.rows.0.on', holds).enabled).toBe(true);
    expect(prefStatusAt(schema, 'g.rows.0', holds).enabled).toBe(true);
    expect(prefStatusAt(schema, 'g.rows.0.size', holds).enabled).toBe(false);
    expect(prefStatusAt(schema, 'g.rows.1.on', holds).enabled).toBe(false);
    expect(prefStatusAt(schema, 'g.rows.1', holds).enabled).toBe(false);
  });
});

describe("an item's own showIf and the switch its enableIf spares", () => {
  const item = {
    kind: 'object', name: 'Row', description: '', default: {},
    showIf: { from: 'item', path: 'visible' }, enableIf: { from: 'item', path: 'on' },
    children: { on: bool('On'), visible: bool('Visible'), x: num('X') },
  } as PrefLeaf;
  const schema: PrefGroup = { name: '', children: { rows: { kind: 'list', name: 'Rows', description: '', default: [], item } as PrefLeaf } };

  it('keeps the switch shown in an entry, as prefStatusAt answers it', () => {
    const holds = prefJudge(schema, () => undefined, { item, value: { on: false, visible: false } });
    const { item: drawn, hidden } = applyPrefEntryConditions(item, 'rows.0', holds, { keepHidden: true });
    expect(hidden.has('rows.0.on')).toBe(false);
    expect(Object.keys((drawn as PrefLeaf & { children: object }).children)).toContain('on');
    expect(prefStatusAt(schema, 'rows.0.on', holds).shown).toBe(true);
  });
});

describe('a switch that is a field of an object leaf', () => {
  const opts = {
    kind: 'object', name: 'Options', description: '', default: {}, children: { on: bool('On'), size: num('Size') },
  } as PrefLeaf;
  const schema: PrefGroup = {
    name: '',
    children: { feature: { name: 'Feature', enableIf: { path: 'feature.opts.on' }, children: { opts, other: num('Other') } } },
  };
  const holds = over({ feature: { opts: { on: false } } });

  it("keeps a nearer owner's condition where two switches pass through one object", () => {
    const inner = { kind: 'object', name: 'Inner', description: '', default: {}, children: { on: bool('On'), ready: bool('Ready') } } as PrefLeaf;
    const both: PrefGroup = {
      name: '',
      children: {
        feature: {
          name: 'Feature',
          enableIf: { path: 'feature.opts.inner.on' },
          children: {
            opts: { kind: 'object', name: 'Options', description: '', default: {}, enableIf: { path: 'feature.opts.inner.ready' }, children: { inner, size: num('Size') } } as PrefLeaf,
          },
        },
      },
    };
    const off = over({ feature: { opts: { inner: { on: false, ready: false } } } });
    expect([...applyPrefConditions(both, off).disabled].sort()).toEqual(['feature', 'feature.opts', 'feature.opts.inner.on', 'feature.opts.size']);
    expect(prefStatusAt(both, 'feature.opts.inner.on', off).enabled).toBe(false);
    expect(prefStatusAt(both, 'feature.opts.inner.ready', off).enabled).toBe(true);
    expect(prefStatusAt(both, 'feature.opts.inner', off).enabled).toBe(true);
  });

  it('stays live, with the object leading to it, while the rest of the group is disabled', () => {
    const { disabled } = applyPrefConditions(schema, holds);
    expect([...disabled].sort()).toEqual(['feature', 'feature.opts.size', 'feature.other']);
    expect(prefStatusAt(schema, 'feature.opts.on', holds).enabled).toBe(true);
    expect(prefStatusAt(schema, 'feature.opts', holds).enabled).toBe(true);
    expect(prefStatusAt(schema, 'feature.opts.size', holds).enabled).toBe(false);
  });
});
