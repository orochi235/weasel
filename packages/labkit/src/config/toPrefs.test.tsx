import { act, screen } from '@testing-library/react';
import type { PrefAction, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { PrefSchemaEditor } from '@weasel-js/prefs-editor';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { icon } from '../icons.gen';
import { f } from './builder';
import { configFromPrefs } from './fromPrefs';
import { resolveConfigSchema } from './resolve';
import { prefsFromConfig } from './toPrefs';
import type { ConfigActionContext, ConfigActionRun, LeafRenderer, SectionSpec } from './types';
import { isRowVisible } from './visible';

const swatch: LeafRenderer = () => null;
const listBody: LeafRenderer = () => null;
const wide = (config: Record<string, unknown>) => (config.cell as number) > 10;

const schema = f.schema({
  showGrid: f.boolean(true).section('Grid', { collapsed: true }),
  cell: f.number(20).range(5, 80).section('Grid'),
  tint: f.color('#ffffff').render(swatch).showIf({ path: 'showGrid' }),
  names: f.value<string[]>([]).dialog(listBody).showIf(wide),
  view: f
    .group({
      zoom: f.number(1).section('Camera'),
      spin: f.boolean(false),
    })
    .resettable()
    .label('View'),
});
const resolved = resolveConfigSchema(schema, []);
const prefs = prefsFromConfig(resolved);

describe('prefsFromConfig', () => {
  it('heads each section with a `PrefSection` over its nodes, and makes a group an `object` leaf at its key', () => {
    const grid = prefs.members.grid as PrefSection;
    expect(grid.name).toBe('Grid');
    expect(Object.keys(grid.members)).toEqual(['showGrid', 'cell']);
    const view = prefs.members.view as PrefLeaf & {
      children: Record<string, unknown>;
      group: unknown;
    };
    expect(view.kind).toBe('object');
    expect(view.group).toEqual({ resettable: true });
    expect(Object.keys((view.children.camera as PrefSection).members)).toEqual(['zoom']);
  });

  it('reads back through `f.prefs` as the schema it came from', () => {
    const again = resolveConfigSchema(configFromPrefs(prefs), []);
    expect(again.group).toEqual(resolved.group);
    // Sections under one group keep their order; those under different groups have none between them.
    const byGroup = (sections: readonly SectionSpec[]) =>
      [...sections].sort((a, b) => a.at.localeCompare(b.at));
    expect(byGroup(again.sections)).toEqual(byGroup(resolved.sections));
    expect([...again.showIf]).toEqual([...resolved.showIf]);
    expect(again.renderers).toEqual(resolved.renderers);
    expect(again.dialogs).toEqual(resolved.dialogs);
    expect(configFromPrefs(prefs).defaults()).toEqual(schema.defaults());
  });

  it('keeps a group’s glyph on its leaf and its lead in its look, and reads both back', () => {
    const glyph = icon('ui:add');
    const bar = resolveConfigSchema(
      f.schema({
        tools: f
          .group({ snap: f.boolean(true) })
          .as('bar')
          .icon(glyph)
          .lead('icon'),
      }),
      [],
    );
    const out = prefsFromConfig(bar).members.tools as PrefLeaf & { group: unknown };
    expect(out.icon).toBe(glyph);
    expect(out.group).toEqual({ as: 'bar', lead: 'icon' });
    const again = resolveConfigSchema(configFromPrefs(prefsFromConfig(bar)), []);
    expect(again.group).toEqual(bar.group);
  });
});

describe('a section titled with digits alone', () => {
  it('keeps its place among the rows on export', () => {
    const dated = resolveConfigSchema(
      f.schema({ name: f.string(''), year: f.number(0).section('2026') }),
      [],
    );
    const out = prefsFromConfig(dated);
    expect(Object.keys(out.members)).toEqual(['name', 'section-2026']);
    expect((out.members['section-2026'] as PrefSection).name).toBe('2026');
  });
});

describe('the order of an exported schema', () => {
  it('is the order the panel draws: loose rows first, then each section, a numeric loose key among them, no section key spelling a member’s', () => {
    const mixed = resolveConfigSchema(
      f.schema({
        0: f.number(0).section('Display'),
        size: f.number(1).section('Display'),
        1: f.boolean(true),
        name: f.string(''),
        grid: f.boolean(false).section('Grid'),
        look: f.group({ a: f.number(0).section('Inner'), b: f.number(0) }),
      }),
      [],
    );
    const out = prefsFromConfig(mixed);
    expect(Object.keys(out.members)).toEqual(['1', 'name', 'look', 'display', 'grid-2']);
    expect(Object.keys((out.members.display as PrefSection).members)).toEqual(['0', 'size']);
    const look = out.members.look as PrefLeaf & { children: Record<string, unknown> };
    expect(Object.keys(look.children)).toEqual(['b', 'inner']);
  });
});

describe('an exported action', () => {
  it('runs on a prefs surface, told the config and writer through its reader and writer', () => {
    const run = vi.fn(({ config, setConfig }: ConfigActionContext) =>
      setConfig('enabled', !(config.enabled as boolean)),
    );
    const out = prefsFromConfig(
      resolveConfigSchema(f.schema({ enabled: f.boolean(true), go: f.action(run) }), []),
    );
    const go = out.members.go as PrefAction;
    const write = vi.fn();
    go.run?.({ path: 'go', read: (at) => ({ enabled: true })[at as 'enabled'], write });
    expect(run).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'go', config: { enabled: true } }),
    );
    expect(write).toHaveBeenCalledWith('enabled', false);
  });

  it('read back through `f.prefs`, still runs where a lab tells it the config', () => {
    const seen = vi.fn();
    const leaf = {
      kind: 'action',
      name: 'Go',
      description: '',
      default: undefined,
      run: ({
        read,
        write,
      }: {
        read: (at: string) => unknown;
        write: (at: string, v: unknown) => void;
      }) => {
        seen(read('n'));
        write('n', 2);
      },
    } as unknown as PrefLeaf;
    const schema = configFromPrefs({
      name: '',
      members: {
        n: { kind: 'number', name: 'N', description: '', default: 1 } as PrefLeaf,
        go: leaf,
      },
    });
    const run = (
      resolveConfigSchema(schema, []).group.children.go as unknown as { run: ConfigActionRun }
    ).run;
    const setConfig = vi.fn();
    run({ path: 'go', config: { n: 5 }, setConfig });
    expect(seen).toHaveBeenCalledWith(5);
    expect(setConfig).toHaveBeenCalledWith('n', 2);
  });
});

describe('an exported group holding an encoded leaf', () => {
  it('leaves that leaf out of the default, as holding nothing reads as its default', () => {
    const door = {
      kind: 'boolean',
      name: 'Open',
      description: '',
      default: false,
      encoding: {
        read: (stored: unknown) => stored === 'open',
        write: (on: boolean) => (on ? 'open' : 'closed'),
      },
    } as PrefLeaf;
    const width = { kind: 'number', name: 'Width', description: '', default: 2 } as PrefLeaf;
    const out = prefsFromConfig({
      group: { name: '', children: { door: { name: 'Door', children: { open: door, width } } } },
      sections: [],
      showIf: new Map(),
      renderers: {},
      dialogs: {},
    });
    expect((out.members.door as PrefLeaf).default).toEqual({ width: 2 });
  });
});

describe('an exported group whose rows read from the group', () => {
  it('reads back reading the same settings', () => {
    const grid = resolveConfigSchema(
      f.schema({
        grid: f.group({
          enabled: f.boolean(true),
          size: f.number(8).showIf({ from: 'group', path: 'enabled' }),
        }),
      }),
      [],
    );
    const again = resolveConfigSchema(configFromPrefs(prefsFromConfig(grid)), []);
    expect(isRowVisible(again, 'grid.size', { grid: { enabled: true, size: 8 } })).toBe(true);
    expect(isRowVisible(again, 'grid.size', { grid: { enabled: false, size: 8 } })).toBe(false);
  });
});

describe('a schema drawn over another, exported and read back', () => {
  it('reads the settings of the schema given as `over` again', () => {
    const over = {
      name: 'Preferences',
      children: {
        view: {
          name: 'View',
          children: {
            grid: { kind: 'boolean', name: 'Grid', description: '', default: true } as PrefLeaf,
          },
        },
      },
    };
    const drawn = resolveConfigSchema(
      f.schema({ angle: f.number(0).showIf({ path: 'view.grid', is: true }) }, { over }),
      [],
    );
    const again = resolveConfigSchema(configFromPrefs(prefsFromConfig(drawn), { over }), []);
    expect(again.over).toBe(over);
    expect(isRowVisible(again, 'angle', { angle: 0 })).toBe(true);
  });
});

function Live() {
  const [edited, setEdited] = useState(prefs);
  return <PrefSchemaEditor schema={edited} onChange={setEdited} />;
}

describe('a sectioned config in PrefSchemaEditor', () => {
  it('shows its sections in the structure tree', () => {
    renderWithIcons(<Live />);
    const tree = screen.getByRole('tree', { name: 'Schema structure' });
    const row = (id: string) => tree.querySelector(`[data-tree-id="${id}"]`);
    for (const id of ['grid', 'grid/showGrid', 'grid/cell', 'tint', 'view'])
      expect(row(id)).not.toBeNull();
  });

  it('exports its sections, conditions, renderers, and dialog rows', async () => {
    renderWithIcons(<Live />);
    await act(async () => {});
    const literal = screen.getByTestId('schema-literal').textContent ?? '';
    expect(literal).toMatch(/grid: \{\s*name: 'Grid',\s*collapsed: true,\s*members: \{/);
    expect(literal).toMatch(/showIf: \{\s*path: 'showGrid',\s*\}/);
    expect(literal).toMatch(/render: KEEP_FROM_SOURCE/);
    expect(literal).toMatch(/dialog: KEEP_FROM_SOURCE/);
    expect(literal).toMatch(/showWhen: KEEP_FROM_SOURCE/);
    expect(literal).toMatch(/camera: \{\s*name: 'Camera',\s*members: \{/);
  });
});
