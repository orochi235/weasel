import { dirname, resolve as resolvePath } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { IndexEntry } from '../story/types';
import { createComponentGraph } from './componentGraph';

const ROOT = '/repo';

/** An in-memory workspace: relative imports and a `@ui` alias for the ui barrel, as vite's resolver would answer. */
function workspace(files: Record<string, string>) {
  const abs = (path: string) => `${ROOT}/${path}`;
  const table = new Map(Object.entries(files).map(([path, code]) => [abs(path), code]));
  const reads: string[] = [];
  const find = (base: string): string | null => {
    for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`]) {
      if (table.has(candidate)) return candidate;
    }
    return null;
  };
  const resolve = async (spec: string, importer: string): Promise<string | null> => {
    if (spec === '@ui') return abs('ui/index.ts');
    if (spec.startsWith('.')) return find(resolvePath(dirname(importer), spec));
    return null;
  };
  const read = (file: string): string => {
    reads.push(file);
    const code = table.get(file);
    if (code === undefined) throw new Error(`no file ${file}`);
    return code;
  };
  return { abs, table, reads, resolve, read };
}

const entry = (title: string, file: string, extra: Partial<IndexEntry> = {}): IndexEntry => ({
  id: `${title}--a`,
  title,
  name: 'A',
  exportName: 'A',
  file: `${ROOT}/${file}`,
  ...extra,
});

const FILES = {
  'ui/index.ts': `export * from './Button/Button';\nexport * from './Dialog';\nexport { Badge } from './Badge/Badge';\n`,
  'ui/Button/Button.tsx': `import { Badge } from '../Badge/Badge';\nexport function Button() { return <Badge />; }\n`,
  'ui/Badge/Badge.tsx': `export const Badge = () => null;\n`,
  'ui/Dialog/index.ts': `export { Dialog } from './Dialog';\n`,
  'ui/Dialog/Dialog.tsx': `import { Button } from '../Button/Button';\nimport { Footer } from './Footer';\nexport const Dialog = () => <Footer><Button /></Footer>;\n`,
  'ui/Dialog/Footer.tsx': `import { Badge } from '@ui';\nexport const Footer = () => <Badge />;\n`,
  'stories/Button.stories.tsx': `import { Button } from '@ui';\nexport default { title: 'ui/Button', component: Button };\nexport const A = {};\n`,
  'stories/Badge.stories.tsx': `import { Badge } from '@ui';\nexport default { title: 'ui/Badge', component: Badge };\nexport const A = {};\n`,
  'stories/Dialog.stories.tsx': `import { Dialog } from '../ui/Dialog';\nexport default { title: 'ui/Dialog', component: Dialog };\nexport const A = {};\n`,
};

const ENTRIES = [
  entry('ui/Button', 'stories/Button.stories.tsx', { componentName: 'Button' }),
  entry('ui/Badge', 'stories/Badge.stories.tsx', { componentName: 'Badge' }),
  entry('ui/Dialog', 'stories/Dialog.stories.tsx', { componentName: 'Dialog' }),
];

describe('createComponentGraph', () => {
  it('orders uses and usedBy as it orders its own titles', async () => {
    const ws = workspace(FILES);
    const entries = ENTRIES.map((e) => (e.title === 'ui/Badge' ? { ...e, title: 'ui/badge' } : e));
    const graph = await createComponentGraph({ root: ROOT, read: ws.read }).build(entries, ws.resolve);
    const order = Object.keys(graph);
    expect(order).toEqual(['ui/badge', 'ui/Button', 'ui/Dialog']);
    expect(graph['ui/Dialog']?.uses).toEqual(['ui/badge', 'ui/Button']);
    expect(graph['ui/badge']?.usedBy).toEqual(['ui/Button', 'ui/Dialog']);
  });

  it('links components through barrels, re-exports and the component’s own relative files', async () => {
    const ws = workspace(FILES);
    const graph = await createComponentGraph({ root: ROOT, read: ws.read }).build(ENTRIES, ws.resolve);
    expect(graph).toEqual({
      'ui/Badge': { source: 'ui/Badge/Badge.tsx', uses: [], usedBy: ['ui/Button', 'ui/Dialog'] },
      'ui/Button': { source: 'ui/Button/Button.tsx', uses: ['ui/Badge'], usedBy: ['ui/Dialog'] },
      'ui/Dialog': { source: 'ui/Dialog/Dialog.tsx', uses: ['ui/Badge', 'ui/Button'], usedBy: [] },
    });
  });

  it('falls back to the import the title names when the meta names no imported component', async () => {
    const ws = workspace({
      ...FILES,
      'stories/Dialog.stories.tsx': `import { Dialog } from '@ui';\nconst Demo = () => <Dialog />;\nexport default { title: 'ui/Dialog', component: Demo };\n`,
    });
    const entries = [...ENTRIES.slice(0, 2), entry('ui/Dialog', 'stories/Dialog.stories.tsx', { componentName: 'Demo' })];
    const graph = await createComponentGraph({ root: ROOT, read: ws.read }).build(entries, ws.resolve);
    expect(graph['ui/Dialog']?.source).toBe('ui/Dialog/Dialog.tsx');
  });

  it('follows a meta component written as a member of a namespace import to that export', async () => {
    const ws = workspace({
      ...FILES,
      'stories/Footer.stories.tsx': `import * as Parts from '../ui/Dialog/Footer';\nexport default { title: 'ui/Parts', component: Parts.Footer };\n`,
    });
    const graph = await createComponentGraph({ root: ROOT, read: ws.read }).build(
      [...ENTRIES, entry('ui/Parts', 'stories/Footer.stories.tsx', { componentName: 'Parts.Footer' })],
      ws.resolve,
    );
    expect(graph['ui/Parts']?.source).toBe('ui/Dialog/Footer.tsx');
  });

  it('follows a meta component written as a member of a named import to the binding its file declares', async () => {
    const ws = workspace({
      ...FILES,
      'ui/Tabs.tsx': `import { Badge } from '@ui';\nimport { Button } from './Button/Button';\nconst Panel = () => <Badge />;\nconst Root = () => <Button />;\nexport const Tabs = Object.assign(Root, { Panel });\nexport const Menu = () => null;\n`,
      'stories/Tabs.stories.tsx': `import { Tabs } from '../ui/Tabs';\nexport default { title: 'ui/Tabs', component: Tabs };\n`,
      'stories/Panel.stories.tsx': `import { Tabs } from '../ui/Tabs';\nexport default { title: 'ui/Tabs Panel', component: Tabs.Panel };\n`,
      'stories/Item.stories.tsx': `import { Menu } from '../ui/Tabs';\nexport default { title: 'ui/Menu Item', component: Menu.Item };\n`,
    });
    const graph = await createComponentGraph({ root: ROOT, read: ws.read }).build(
      [
        ...ENTRIES,
        entry('ui/Tabs', 'stories/Tabs.stories.tsx', { componentName: 'Tabs' }),
        entry('ui/Tabs Panel', 'stories/Panel.stories.tsx', { componentName: 'Tabs.Panel' }),
        entry('ui/Menu Item', 'stories/Item.stories.tsx', { componentName: 'Menu.Item' }),
      ],
      ws.resolve,
    );
    expect(graph['ui/Tabs']?.uses).toEqual(['ui/Button', 'ui/Tabs Panel']);
    expect(graph['ui/Tabs Panel']?.uses).toEqual(['ui/Badge']);
    expect(graph['ui/Menu Item']?.source).toBeNull();
  });

  it('follows every member of a dotted meta component, and finds nothing where one is missing', async () => {
    const ws = workspace({
      ...FILES,
      'ui/Menu.tsx': `import { Badge } from '@ui';\nconst Icon = () => <Badge />;\nconst Item = Object.assign(() => null, { Icon });\nexport const Menu = Object.assign(() => null, { Item });\n`,
      'stories/Icon.stories.tsx': `import { Menu } from '../ui/Menu';\nexport default { title: 'ui/Menu Icon', component: Menu.Item.Icon };\n`,
      'stories/Gap.stories.tsx': `import { Menu } from '../ui/Menu';\nexport default { title: 'ui/Menu Gap', component: Menu.Item.Gap };\n`,
    });
    const graph = await createComponentGraph({ root: ROOT, read: ws.read }).build(
      [
        ...ENTRIES,
        entry('ui/Menu Icon', 'stories/Icon.stories.tsx', { componentName: 'Menu.Item.Icon' }),
        entry('ui/Menu Gap', 'stories/Gap.stories.tsx', { componentName: 'Menu.Item.Gap' }),
      ],
      ws.resolve,
    );
    expect(graph['ui/Menu Icon']?.uses).toEqual(['ui/Badge']);
    expect(graph['ui/Menu Gap']?.source).toBeNull();
  });

  it("walks a helper in the component's own directory whose name starts with two dots", async () => {
    const ws = workspace({
      ...FILES,
      'ui/Dialog/Dialog.tsx': `import { Shell } from './..shell';\nexport const Dialog = () => <Shell />;\n`,
      'ui/Dialog/..shell.tsx': `import { Badge } from '@ui';\nexport const Shell = () => <Badge />;\n`,
    });
    const graph = await createComponentGraph({ root: ROOT, read: ws.read }).build(ENTRIES, ws.resolve);
    expect(graph['ui/Dialog']?.uses).toEqual(['ui/Badge']);
  });

  it('gives a component with no findable source no edges, and says so with a null source', async () => {
    const ws = workspace({
      ...FILES,
      'stories/Loose.stories.tsx': `export default { title: 'ui/Loose' };\nexport const A = {};\n`,
    });
    const graph = await createComponentGraph({ root: ROOT, read: ws.read }).build(
      [...ENTRIES, entry('ui/Loose', 'stories/Loose.stories.tsx')],
      ws.resolve,
    );
    expect(graph['ui/Loose']).toEqual({ source: null, uses: [], usedBy: [] });
  });

  it('leaves galleries out as nodes', async () => {
    const ws = workspace({
      ...FILES,
      'stories/All.stories.tsx': `import { Dialog } from '@ui';\nexport default { title: 'ui/All', component: Dialog, tags: ['gallery'] };\n`,
    });
    const graph = await createComponentGraph({ root: ROOT, read: ws.read }).build(
      [...ENTRIES, entry('ui/All', 'stories/All.stories.tsx', { componentName: 'Dialog', tags: ['gallery'] })],
      ws.resolve,
    );
    expect(Object.keys(graph)).not.toContain('ui/All');
    expect(graph['ui/Button']?.usedBy).toEqual(['ui/Dialog']);
  });

  it('walks only the helper bindings a component imports, through a re-export', async () => {
    const ws = workspace({
      ...FILES,
      'ui/Dialog/Dialog.tsx': `import { renderA } from './helpers';\nexport const Dialog = () => renderA();\n`,
      'ui/Dialog/helpers.tsx': `export { renderA } from './renderA';\nimport { Button } from '../Button/Button';\nexport const renderB = () => <Button />;\n`,
      'ui/Dialog/renderA.tsx': `import { Badge } from '@ui';\nimport { Button } from '../Button/Button';\nexport const renderA = () => <Badge />;\nexport const renderC = () => <Button />;\n`,
    });
    const graph = await createComponentGraph({ root: ROOT, read: ws.read }).build(ENTRIES, ws.resolve);
    expect(graph['ui/Dialog']?.uses).toEqual(['ui/Badge']);
  });

  it('links a component rendered as a member of a namespace import, from a component file or through a barrel', async () => {
    const ws = workspace({
      ...FILES,
      'ui/Menu/Menu.tsx': `import * as Parts from './parts';\nimport * as Direct from './Item';\nexport const Menu = () => <Parts.Item />;\nexport const Bar = () => Direct.Item();\nexport const Baz = () => <Parts.Other />;\nexport const Qux = () => <><Baz /><Parts.Item /></>;\n`,
      'ui/Menu/parts/index.ts': `export { Item } from '../Item';\nexport { Other } from '../Other';\n`,
      'ui/Menu/Other.tsx': `export const Other = () => null;\n`,
      'ui/Menu/Item.tsx': `export const Item = () => null;\n`,
      'stories/Menu.stories.tsx': `import { Menu } from '../ui/Menu/Menu';\nexport default { title: 'ui/Menu', component: Menu };\n`,
      'stories/Bar.stories.tsx': `import { Bar } from '../ui/Menu/Menu';\nexport default { title: 'ui/Bar', component: Bar };\n`,
      'stories/Item.stories.tsx': `import { Item } from '../ui/Menu/Item';\nexport default { title: 'ui/Item', component: Item };\n`,
      'stories/Other.stories.tsx': `import { Other } from '../ui/Menu/Other';\nexport default { title: 'ui/Other', component: Other };\n`,
      'stories/Baz.stories.tsx': `import { Baz } from '../ui/Menu/Menu';\nexport default { title: 'ui/Baz', component: Baz };\n`,
      'stories/Qux.stories.tsx': `import { Qux } from '../ui/Menu/Menu';\nexport default { title: 'ui/Qux', component: Qux };\n`,
    });
    const graph = await createComponentGraph({ root: ROOT, read: ws.read }).build(
      [
        ...ENTRIES,
        entry('ui/Menu', 'stories/Menu.stories.tsx', { componentName: 'Menu' }),
        entry('ui/Bar', 'stories/Bar.stories.tsx', { componentName: 'Bar' }),
        entry('ui/Item', 'stories/Item.stories.tsx', { componentName: 'Item' }),
        entry('ui/Other', 'stories/Other.stories.tsx', { componentName: 'Other' }),
        entry('ui/Baz', 'stories/Baz.stories.tsx', { componentName: 'Baz' }),
        entry('ui/Qux', 'stories/Qux.stories.tsx', { componentName: 'Qux' }),
      ],
      ws.resolve,
    );
    expect(graph['ui/Menu']?.uses).toEqual(['ui/Item']);
    expect(graph['ui/Bar']?.uses).toEqual(['ui/Item']);
    expect(graph['ui/Item']?.usedBy).toEqual(['ui/Bar', 'ui/Menu', 'ui/Qux']);
    expect(graph['ui/Qux']?.uses).toEqual(['ui/Baz', 'ui/Item']);
  });

  it('counts only the imports the component’s own declaration reaches in a file it shares', async () => {
    const ws = workspace({
      ...FILES,
      'ui/Button/Button.tsx': `import { Badge } from '../Badge/Badge';\nconst Label = () => <Badge />;\nexport function Button() { return <Label />; }\nexport function Plain() { return null; }\n`,
      'stories/Plain.stories.tsx': `import { Plain } from '../ui/Button/Button';\nexport default { title: 'ui/Plain', component: Plain };\n`,
    });
    const graph = await createComponentGraph({ root: ROOT, read: ws.read }).build(
      [...ENTRIES, entry('ui/Plain', 'stories/Plain.stories.tsx', { componentName: 'Plain' })],
      ws.resolve,
    );
    expect(graph['ui/Button']?.uses).toEqual(['ui/Badge']);
    expect(graph['ui/Plain']?.uses).toEqual([]);
  });

  it('drops files from removed stories and keeps files still reached', async () => {
    const ws = workspace(FILES);
    const deps = createComponentGraph({ root: ROOT, read: ws.read });
    await deps.build(ENTRIES, ws.resolve);
    deps.reset();
    ws.reads.length = 0;
    await deps.build(ENTRIES.slice(0, 2), ws.resolve);
    expect(ws.reads).toEqual([]);
    expect(deps.invalidate(ws.abs('ui/Dialog/Dialog.tsx'))).toBe(false);
  });

  it('keeps the files reached by overlapping builds', async () => {
    const ws = workspace(FILES);
    const deps = createComponentGraph({ root: ROOT, read: ws.read });
    let open = (): void => {};
    const gate = new Promise<void>((resolve) => {
      open = resolve;
    });
    const first = deps.build(ENTRIES.slice(0, 2), async (spec, importer) => {
      await gate;
      return ws.resolve(spec, importer);
    });
    await deps.build(ENTRIES.slice(2), ws.resolve);
    open();
    await first;
    expect(deps.invalidate(ws.abs('stories/Button.stories.tsx'))).toBe(true);
    expect(deps.invalidate(ws.abs('stories/Dialog.stories.tsx'))).toBe(true);
  });

  it('re-reads only the files an invalidation names', async () => {
    const ws = workspace(FILES);
    const deps = createComponentGraph({ root: ROOT, read: ws.read });
    await deps.build(ENTRIES, ws.resolve);
    ws.reads.length = 0;
    ws.table.set(ws.abs('ui/Badge/Badge.tsx'), `import { Button } from '../Button/Button';\nexport const Badge = () => <Button />;\n`);
    expect(deps.invalidate(ws.abs('ui/Badge/Badge.tsx'))).toBe(true);
    expect(deps.invalidate(ws.abs('elsewhere.ts'))).toBe(false);
    const graph = await deps.build(ENTRIES, ws.resolve);
    expect(ws.reads).toEqual([ws.abs('ui/Badge/Badge.tsx')]);
    expect(graph['ui/Badge']?.uses).toEqual(['ui/Button']);
  });

  it('reads a file again after a reset when it could not be read before: one deleted and created again', async () => {
    const ws = workspace(FILES);
    const deps = createComponentGraph({ root: ROOT, read: ws.read });
    await deps.build(ENTRIES, ws.resolve);
    const badge = ws.abs('ui/Badge/Badge.tsx');
    const code = ws.table.get(badge)!;
    ws.table.delete(badge);
    deps.invalidate(badge);
    // The story file's resolution still names the deleted file, so this build reads it and fails.
    await deps.build(ENTRIES, async (spec, importer) => (spec === '@ui' ? ws.abs('ui/index.ts') : ws.resolve(spec, importer)));
    ws.table.set(badge, code);
    deps.reset();
    const graph = await deps.build(ENTRIES, ws.resolve);
    expect(graph['ui/Badge']?.source).toBe('ui/Badge/Badge.tsx');
    expect(graph['ui/Button']?.uses).toEqual(['ui/Badge']);
  });

  it('skips a file that fails to parse rather than failing the graph', async () => {
    const ws = workspace({ ...FILES, 'ui/Badge/Badge.tsx': `export const Badge = (` });
    const graph = await createComponentGraph({ root: ROOT, read: ws.read }).build(ENTRIES, ws.resolve);
    expect(graph['ui/Badge']).toEqual({ source: null, uses: [], usedBy: [] });
    expect(graph['ui/Button']?.uses).toEqual([]);
  });

  describe('through a namespace or a compound component', () => {
    const PARTS = {
      'ui/Kit/parts.tsx': `export { Button } from '../Button/Button';\nexport { Badge } from '../Badge/Badge';\n`,
      'ui/Kit/stars.tsx': `export * from '../Button/Button';\nexport * from '../Badge/Badge';\n`,
      'ui/barrel.ts': `export * as Parts from './Kit/parts';\n`,
      'ui/Kit/Tabs.tsx': `import { Badge } from '@ui';\nconst Panel = () => null;\nconst Root = () => null;\nexport const Tabs = Object.assign(Root, { Panel });\n`,
    };
    /** The components `Kit`, declared by `code` in `ui/Kit/Kit.tsx`, uses. */
    const usesOf = async (code: string): Promise<string[] | undefined> => {
      const story = (name: string, from: string) => `import { ${name} } from '${from}';\nexport default { component: ${name} };\n`;
      const ws = workspace({
        ...FILES,
        ...PARTS,
        'ui/Kit/Kit.tsx': code,
        'stories/Kit.stories.tsx': story('Kit', '../ui/Kit/Kit'),
        'stories/Tabs.stories.tsx': story('Tabs', '../ui/Kit/Tabs'),
      });
      const entries = [
        ...ENTRIES,
        entry('ui/Kit', 'stories/Kit.stories.tsx', { componentName: 'Kit' }),
        entry('ui/Tabs', 'stories/Tabs.stories.tsx', { componentName: 'Tabs' }),
        entry('ui/Tabs Panel', 'stories/Tabs.stories.tsx', { componentName: 'Tabs.Panel' }),
      ];
      return (await createComponentGraph({ root: ROOT, read: ws.read }).build(entries, ws.resolve))['ui/Kit']?.uses;
    };

    it('reads a member destructured off a namespace beside one read by name', async () => {
      const kit = `import * as Parts from './parts';\nexport const Kit = () => { const { Button } = Parts; return <><Button /><Parts.Badge /></>; };\n`;
      expect(await usesOf(kit)).toEqual(['ui/Badge', 'ui/Button']);
      expect(await usesOf(kit.replace('<Parts.Badge />', ''))).toEqual(['ui/Button']);
    });

    it('reaches every component of a namespace used whole beside one read by name, through export *', async () => {
      for (const file of ['parts', 'stars']) {
        expect(await usesOf(`import * as Parts from './${file}';\nexport const Kit = () => <><Parts.Button />{draw(Parts)}</>;\n`), file).toEqual([
          'ui/Badge',
          'ui/Button',
        ]);
      }
    });

    it('follows a member of a namespace a barrel outside the directory re-exports by name', async () => {
      expect(await usesOf(`import { Parts } from '../barrel';\nexport const Kit = () => <Parts.Button />;\n`)).toEqual(['ui/Button']);
      expect(await usesOf(`import { Parts } from '../barrel';\nconst { Button } = Parts;\nexport const Kit = () => <Button />;\n`)).toEqual(['ui/Button']);
      expect(await usesOf(`import * as All from '../barrel';\nexport const Kit = () => <All.Parts.Button />;\n`)).toEqual(['ui/Button']);
    });

    it('reaches both a compound component and the member read off it', async () => {
      expect(await usesOf(`import { Tabs } from './Tabs';\nexport const Kit = () => <Tabs.Panel />;\n`)).toEqual(['ui/Tabs', 'ui/Tabs Panel']);
      expect(await usesOf(`import { Tabs } from './Tabs';\nexport const Kit = () => <Tabs />;\n`)).toEqual(['ui/Tabs']);
    });

    it('follows a member read off a const alias of a namespace, and off a let only as the namespace whole', async () => {
      for (const file of ['parts', 'stars']) {
        const kit = `import * as Parts from './${file}';\nconst UI = Parts;\nexport const Kit = () => <UI.Button />;\n`;
        expect(await usesOf(kit), file).toEqual(['ui/Button']);
        expect(await usesOf(kit.replace('const UI', 'let UI')), file).toEqual(['ui/Badge', 'ui/Button']);
      }
    });
  });
});
