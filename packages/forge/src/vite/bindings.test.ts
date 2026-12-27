import { describe, expect, it } from 'vitest';
import type { IndexEntry } from '../story/types.ts';
import { createBindings } from './bindings.ts';
import { moduleInfo } from './moduleInfo.ts';

const FILES: Record<string, string> = {
  '/a.ts': "export * from './b';\nexport * from './c';\n",
  '/b.ts': "export * from './a';\nexport const B = 1;\n",
  '/c.ts': "export * from './a';\n",
  '/story.ts': "import { Missing, B } from './a';\n",
};

describe('createBindings', () => {
  it('visits each module of an export * cycle once per name it looks up', async () => {
    let reads = 0;
    const info = (file: string) => {
      reads++;
      return moduleInfo(FILES[file]!, file);
    };
    const bindings = createBindings(info, new Map(), async (spec) => `/${spec.slice(2)}.ts`);
    const imports = moduleInfo(FILES['/story.ts']!, '/story.ts').imports;
    expect(await bindings.importKey('/story.ts', imports.get('Missing')!)).toBeNull();
    expect(reads).toBeLessThan(10);
    expect(await bindings.importKey('/story.ts', imports.get('B')!)).toBe('/b.ts#B');
  });

  it('asks again for an import whose resolution failed, rather than keeping it as unresolvable', async () => {
    let calls = 0;
    const bindings = createBindings(() => null, new Map(), async () => {
      if (++calls === 1) throw new Error('not ready');
      return '/b.ts';
    });
    expect(await bindings.resolveFrom('./b', '/story.ts')).toBeNull();
    expect(await bindings.resolveFrom('./b', '/story.ts')).toBe('/b.ts');
  });
});

/** Bindings over `files`, resolving `./x` to `/x.ts` and anything else to a dependency. */
const bindingsOver = (files: Record<string, string>) =>
  createBindings(
    (file) => {
      const code = files[file];
      return code === undefined ? null : moduleInfo(code, file);
    },
    new Map(),
    async (spec) => (spec.startsWith('./') ? `/${spec.slice(2)}.ts` : `/node_modules/${spec}/index.js`),
  );

const entry = (file: string, title: string, componentName?: string) => ({ file, title, componentName }) as IndexEntry;

describe('createBindings.componentOf', () => {
  it('finds members assigned to a const alias, including namespace members', async () => {
    const bindings = bindingsOver({
      '/button.ts': 'export const Button = 1;',
      '/tabs.ts': "import * as widgets from './button'; const Root = {}; export const Tabs = Root; const Panel = 0; const Body = 1; Tabs.Panel = Panel; Root.Panel = Panel; Tabs.Panel = Body; Tabs.Widgets = widgets;",
      '/story.ts': "import { Tabs } from './tabs';",
    });
    expect(await bindings.componentOf(entry('/story.ts', 'Controls/Tabs', 'Tabs.Widgets.Button'))).toBe('/button.ts#Button');
    expect(await bindings.componentOf(entry('/story.ts', 'Controls/Tabs', 'Tabs.Panel'))).toBe('/tabs.ts#Body');
  });

  it('follows assigned members of a story-local compound to their imported declarations', async () => {
    const bindings = bindingsOver({
      '/button.ts': 'export const Button = 1;',
      '/story.ts': "import { Button } from './button'; const Root = {}; const Parts = Object.assign(Root, { Trigger: Button });",
    });
    expect(await bindings.componentOf(entry('/story.ts', 'Controls/Tabs', 'Parts.Trigger'))).toBe('/button.ts#Button');
  });

  it('keys a component exported under a const alias as the binding the alias names', async () => {
    const bindings = bindingsOver({
      '/button.ts': 'export function Button() { return null; }\nexport const Primary = Button;\n',
      '/button.stories.ts': "import { Primary } from './button';\nexport default { component: Primary };\n",
      '/toolbar.ts': "import { Button } from './button';\nexport function Toolbar() { return Button; }\n",
    });
    expect(await bindings.componentOf(entry('/button.stories.ts', 'Controls/Button', 'Primary'))).toBe('/button.ts#Button');
    expect(await bindings.importKey('/toolbar.ts', { spec: './button', imported: 'Button' })).toBe('/button.ts#Button');
  });

  it("follows a story file's local alias of an imported component", async () => {
    const bindings = bindingsOver({
      '/button.ts': 'export function Button() { return null; }\n',
      '/demo.stories.ts': "import { Button } from './button';\nconst DemoButton = Button;\nexport default { title: 'Controls/Buttons', component: DemoButton };\n",
    });
    expect(await bindings.componentOf(entry('/demo.stories.ts', 'Controls/Buttons', 'DemoButton'))).toBe('/button.ts#Button');
  });
  it("resolves a compound component's member through the owner's own assignment, not a same-named import", async () => {
    const bindings = bindingsOver({
      '/panel.ts': 'export function Panel() { return null; }\n',
      '/tabs.ts':
        "import { Panel } from './panel';\nfunction Root() { return null; }\nfunction Body() { return null; }\nexport const Tabs = Object.assign(Root, { Panel: Body });\n",
      '/menu.ts': "import { Item } from './panel';\nexport function Menu() { return null; }\nfunction Entry() { return null; }\nMenu.Item = Entry;\n",
      '/tabs.stories.ts': "import { Tabs } from './tabs';\nimport { Menu } from './menu';\n",
    });
    expect(await bindings.componentOf(entry('/tabs.stories.ts', 'Layout/Tabs', 'Tabs.Panel'))).toBe('/tabs.ts#Body');
    expect(await bindings.componentOf(entry('/tabs.stories.ts', 'Layout/Menu', 'Menu.Item'))).toBe('/menu.ts#Entry');
  });
  it('links nothing to a member last set to an inline component, though the file has a binding of its name', async () => {
    const bindings = bindingsOver({
      '/tabs.ts': 'function Root() {}\nfunction Old() {}\nfunction Panel() {}\nexport const Tabs = Object.assign(Root, { Panel: Old, List: Old }, { Panel: () => null });\n',
      '/story.ts': "import { Tabs } from './tabs';\n",
    });
    expect(await bindings.componentOf(entry('/story.ts', 'Kit/Thing', 'Tabs.Panel'))).toBeNull();
    expect(await bindings.componentOf(entry('/story.ts', 'Kit/Thing', 'Tabs.List'))).toBe('/tabs.ts#Old');
  });
  it("resolves a member of a namespace a barrel re-exports, as a direct namespace import's member is", async () => {
    const bindings = bindingsOver({
      '/widgets.ts': 'export function Button() { return null; }\n',
      '/index.ts': "export * as Widgets from './widgets';\nimport * as W from './widgets';\nexport { W as Parts };\n",
      '/star.ts': "export * from './index';\n",
      '/story.ts': "import { Widgets } from './index';\nimport { Parts } from './star';\nimport * as Direct from './widgets';\n",
    });
    for (const name of ['Widgets.Button', 'Parts.Button', 'Direct.Button']) {
      expect(await bindings.componentOf(entry('/story.ts', 'Kit/Thing', name))).toBe('/widgets.ts#Button');
    }
    expect(await bindings.componentOf(entry('/story.ts', 'Kit/Thing', 'Widgets'))).toBeNull();
  });
  it('ends on members and const picks that lead back to each other', async () => {
    const bindings = bindingsOver({
      '/loop.ts': 'function Root() {}\nRoot.Next = Turn;\nconst Turn = Root.Next.Next.Next;\nconst a = b.x;\nconst b = a.y;\nexport { Root, a };\n',
      '/story.ts': "import { Root, a } from './loop';\n",
    });
    expect(await bindings.componentOf(entry('/story.ts', 'Kit/Thing', 'Root.Next'))).toBe('/loop.ts#Turn');
    expect(await bindings.componentOf(entry('/story.ts', 'Kit/Thing', 'a'))).toBe('/loop.ts#a');
  });
});
