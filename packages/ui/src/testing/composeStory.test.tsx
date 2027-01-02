import { createContext, createElement, useContext, useState, type ComponentType, type ReactNode } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { storiesOf } from './composeStory';

const NATIVE = Symbol.for('weaselforge.native');
type Ctx = Record<string, unknown>;
const names = (mod: Record<string, unknown>) => storiesOf(mod).map(([name]) => name);
const text = (story: ComponentType) => render(createElement(story)).container.textContent;

describe('storiesOf', () => {
  it('takes only story() exports from a native module', () => {
    const mod = {
      default: { [NATIVE]: 'meta' },
      Plain: { [NATIVE]: 'story', render: () => 'plain' },
      sampleRows: (n: number) => Array.from({ length: n }),
      table: { rows: 3 },
    };
    expect(names(mod)).toEqual(['Plain']);
  });

  it('gives each mount of a native story a config of its own, from a fresh defaults call', () => {
    const seen: unknown[] = [];
    const mod = {
      default: { [NATIVE]: 'meta' },
      Trial: { [NATIVE]: 'story', config: { nodes: {}, defaults: () => ({ rows: [] }) }, render: ({ config }: Ctx) => (seen.push(config), null) },
    };
    const [[, story]] = storiesOf(mod);
    render(createElement(story));
    render(createElement(story));
    expect(seen).toHaveLength(2);
    expect(seen[0]).not.toBe(seen[1]);
  });

  it("lets a native story's controls write its config, by dotted path", () => {
    const mod = {
      default: { [NATIVE]: 'meta' },
      Track: {
        [NATIVE]: 'story',
        config: { nodes: {}, defaults: () => ({ direction: 'up', track: { stations: 2 } }) },
        render: ({ config, setConfig }: Ctx) => {
          const c = config as { direction: string; track: { stations: number } };
          const write = setConfig as (path: string, value: unknown) => void;
          return createElement(
            'button',
            { type: 'button', onClick: () => (write('direction', 'down'), write('track.stations', 5)) },
            `${c.direction} ${c.track.stations}`,
          );
        },
      },
    };
    const [[, story]] = storiesOf(mod);
    const view = render(createElement(story));
    fireEvent.click(view.getByRole('button'));
    expect(view.getByRole('button').textContent).toBe('down 5');
  });

  it.each([
    ["the whole config at ''", '', { items: ['z'] }, { items: ['z'] }],
    ['a list entry by its index', 'items.1', 'z', { items: ['a', 'z'], size: 1 }],
  ])("lets a native story's controls write %s", (_, path, value, after) => {
    const mod = {
      default: { [NATIVE]: 'meta' },
      Rows: {
        [NATIVE]: 'story',
        config: { nodes: {}, defaults: () => ({ items: ['a', 'b'], size: 1 }) },
        render: ({ config, setConfig }: Ctx) =>
          createElement('button', { type: 'button', onClick: () => (setConfig as (path: string, value: unknown) => void)(path, value) }, JSON.stringify(config)),
      },
    };
    const [[, story]] = storiesOf(mod);
    const view = render(createElement(story));
    fireEvent.click(view.getByRole('button'));
    expect(JSON.parse(view.getByRole('button').textContent!)).toEqual(after);
  });

  it('skips what a CSF meta excludes, and keeps only what it includes', () => {
    const component = () => 'tag';
    expect(names({ default: { component, excludeStories: /Data$/ }, Basic: {}, sampleData: {} })).toEqual(['Basic']);
    expect(names({ default: { component, excludeStories: ['helper'] }, Basic: {}, helper: () => 'h' })).toEqual(['Basic']);
    expect(names({ default: { component, includeStories: ['Basic'] }, Basic: {}, Other: {} })).toEqual(['Basic']);
    expect(names({ default: { component }, Basic: {}, __namedExportsOrder: ['Basic'] })).toEqual(['Basic']);
  });

  it('takes a double-underscore export the meta includes, and leaves out only the reserved ones', () => {
    const component = () => 'tag';
    const reserved = { __esModule: true, __forgeArgTypes: {}, __forgeApi: {} };
    expect(names({ default: { component, includeStories: ['__Example'] }, __Example: {}, Other: {} })).toEqual(['__Example']);
    expect(names({ default: { component }, __Example: {}, ...reserved })).toEqual(['__Example']);
  });

  it("keeps a CSF 2 function story's hoisted args and decorators", () => {
    const Primary = Object.assign((args: Ctx) => `label=${String(args.label)}`, {
      args: { label: 'Go' },
      decorators: [(Story: ComponentType): ReactNode => createElement('b', null, '[', createElement(Story), ']')],
    });
    const [[, story]] = storiesOf({ default: {}, Primary });
    expect(text(story)).toBe('[label=Go]');
  });

  it('passes a story its parameters, globals, and display name', () => {
    const seen: Ctx[] = [];
    const mod = {
      default: { title: 'Kit/Tag', parameters: { a: { x: 1 } }, globals: { theme: 'light' } },
      Dark: {
        name: 'Dark tag',
        parameters: { a: { y: 2 } },
        globals: { theme: 'dark' },
        render: (_: Ctx, ctx: Ctx) => (seen.push(ctx), null),
      },
      noName_tag: { render: (_: Ctx, ctx: Ctx) => (seen.push(ctx), null) },
    };
    for (const [, story] of storiesOf(mod)) render(createElement(story));
    expect(seen[0]).toMatchObject({ parameters: { a: { x: 1, y: 2 } }, globals: { theme: 'dark' }, name: 'Dark tag', title: 'Kit/Tag' });
    expect(seen[1]).toMatchObject({ globals: { theme: 'light' }, name: 'No Name Tag' });
  });

  it('leaves out an arg a story overrides with undefined, in its args and its context', () => {
    const seen: Ctx[] = [];
    const mod = {
      default: { args: { label: 'Go', size: 2 } },
      S: { args: { label: undefined }, render: (args: Ctx, ctx: Ctx) => (seen.push(args, ctx.args as Ctx), null) },
    };
    render(createElement(storiesOf(mod)[0]![1]));
    for (const args of seen) expect(Object.keys(args)).toEqual(['size']);
  });

  it("gives a story's context the id forge gives it", () => {
    const ids: unknown[] = [];
    const draw = (_: Ctx, ctx: Ctx) => (ids.push(ctx.id), null);
    const stories = [
      ...storiesOf({ default: { title: 'UI/Button' }, Primary: { render: draw }, withIcon2: { render: draw } }),
      ...storiesOf({ default: { title: 'UI/Button', id: 'kit-button' }, Primary: { render: draw } }),
    ];
    for (const [, story] of stories) render(createElement(story));
    expect(ids).toEqual(['ui-button--primary', 'ui-button--with-icon-2', 'kit-button--primary']);
  });

  it('keeps a story with no render, drawing its decorators around nothing', () => {
    const frame = (Story: ComponentType): ReactNode => createElement('i', null, 'fixture', createElement(Story));
    const [[, story]] = storiesOf({ default: {}, Bare: { decorators: [frame] } });
    expect(text(story)).toBe('fixture');
  });

  describe('a story revealed or provided for by its decorator', () => {
    function Counter(): ReactNode {
      const [n] = useState(7);
      return `count ${n}`;
    }
    const Theme = createContext('default');

    it('mounts a CSF story a decorator starts calling, with hooks of its own', () => {
      function Toggle({ Story }: { Story: () => ReactNode }): ReactNode {
        const [on, setOn] = useState(false);
        return createElement('button', { type: 'button', onClick: () => setOn(true) }, on ? Story() : 'off');
      }
      const decorate = (Story: ComponentType) => createElement(Toggle, { Story: Story as () => ReactNode });
      const [[, story]] = storiesOf({ default: {}, S: { render: Counter, decorators: [decorate] } });
      const view = render(createElement(story));
      fireEvent.click(view.getByRole('button'));
      expect(view.getByRole('button').textContent).toBe('count 7');
    });

    it('mounts a native story a decorator starts calling, with hooks of its own', () => {
      let reveal = () => {};
      function Decorate(inner: () => ReactNode): ReactNode {
        const [on, setOn] = useState(false);
        reveal = () => setOn(true);
        return on ? inner() : 'off';
      }
      const mod = {
        default: { [NATIVE]: 'meta' },
        S: { [NATIVE]: 'story', render: function Count() { return `count ${useState(7)[0]}`; }, decorators: [Decorate] },
      };
      const [[, story]] = storiesOf(mod);
      const view = render(createElement(story));
      act(() => reveal());
      expect(view.container.textContent).toBe('count 7');
    });

    it('renders a native story below the providers its decorator supplies', () => {
      const decorate = (inner: () => ReactNode) => createElement(Theme.Provider, { value: 'dark' }, inner());
      const mod = {
        default: { [NATIVE]: 'meta' },
        S: { [NATIVE]: 'story', render: function Themed() { return useContext(Theme); }, decorators: [decorate] },
      };
      const [[, story]] = storiesOf(mod);
      expect(text(story)).toBe('dark');
    });
  });

  describe('parameters', () => {
    const parametersOf = (meta: Ctx, story: Ctx): Ctx => {
      const seen: Ctx[] = [];
      const [[, Story]] = storiesOf({ default: meta, S: { ...story, render: (_: Ctx, ctx: Ctx) => (seen.push(ctx), null) } });
      render(createElement(Story));
      return seen[0]?.parameters as Ctx;
    };

    it('merges a nested dictionary from another realm or with no prototype into the meta\'s', () => {
      const meta = { parameters: { panel: { label: 'Preview', side: 'left' } } };
      expect(parametersOf(meta, { parameters: structuredClone({ panel: { side: 'right' } }) })).toEqual({ panel: { label: 'Preview', side: 'right' } });
      const bare = Object.assign(Object.create(null) as Ctx, { side: 'right' });
      expect(parametersOf(meta, { parameters: { panel: bare } })).toMatchObject({ panel: { label: 'Preview', side: 'right' } });
    });

    it('keeps an inherited value a story sets to undefined', () => {
      expect(parametersOf({ parameters: { panel: { label: 'Preview' } } }, { parameters: { panel: { label: undefined } } })).toEqual({ panel: { label: 'Preview' } });
    });

    it('keeps a parameter named __proto__ as an own key', () => {
      const merged = parametersOf({ parameters: JSON.parse('{"__proto__": {"a": 1}}') as Ctx }, { parameters: JSON.parse('{"__proto__": {"b": 2}}') as Ctx });
      expect(Object.getPrototypeOf(merged)).toBe(Object.prototype);
      expect(Object.getOwnPropertyDescriptor(merged, '__proto__')?.value).toEqual({ a: 1, b: 2 });
    });
  });
});

it('starts a sticky story filter at the beginning of every export name', () => {
  const includeStories = /Example/y;
  includeStories.lastIndex = 3;
  expect(storiesOf({ default: { includeStories }, BadExample: {}, Example: {} }).map(([name]) => name)).toEqual(['Example']);
  expect(includeStories.lastIndex).toBe(3);
});

it('preserves undefined from a native state initializer', () => {
  const [[, Story]] = storiesOf({
    default: { [NATIVE]: 'meta' },
    Example: { [NATIVE]: 'story', initialState: () => undefined, render: ({ state }: Ctx) => String(state) },
  });
  expect(text(Story)).toBe('undefined');
});
