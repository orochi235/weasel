import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { answerSchema } from '../protocol/schema';
import { storyDossier } from '../shell/info/dossier';
import { StoryRoleContext } from './argsContext';
import { useArgs } from './shims/preview-api';
import { API_EXPORT } from '../story/api';
import type { LoadedStory, StoryContext } from '../story/types';
import { loadCsfModule } from './loadCsfModule';

const AUTO_TITLE = 'ui/Auto';

const ctxFor = (story: LoadedStory, patch: Partial<StoryContext> = {}): StoryContext => ({
  config: story.config.defaults(),
  setConfig: vi.fn(),
  state: null,
  setState: vi.fn(),
  globals: {},
  title: story.title,
  name: story.name,
  ...patch,
});

function RenderStory({ story, ctx }: { story: LoadedStory; ctx: StoryContext }): ReactNode {
  return story.render(ctx);
}

/** Mirrors the frame's StoryHost: `render`, then the story's decorators innermost first. */
function Harness({ story, ctx }: { story: LoadedStory; ctx: StoryContext }): ReactNode {
  let inner: () => ReactNode = () => <RenderStory story={story} ctx={ctx} />;
  for (const decorate of story.decorators) {
    const wrapped = inner;
    inner = () => decorate(wrapped, ctx);
  }
  return inner();
}

const show = (story: LoadedStory, ctx: StoryContext = ctxFor(story)) => render(<Harness story={story} ctx={ctx} />);

function Button({ label, onClick }: { label: string; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick}>
      {label}
    </button>
  );
}

describe('loadCsfModule', () => {
  it('names and ids stories the way Storybook and the indexer do', () => {
    const stories = loadCsfModule(
      {
        default: { title: 'ui/Button', excludeStories: /^helper/ },
        Named: { name: 'A named one' },
        Legacy: { storyName: 'Old name' },
        Primary: {},
        helperData: {},
        notAStory: 42,
        __namedExportsOrder: ['Primary', 'missing', 'Named'],
      },
      'ui/Button',
    );
    expect(stories.map((s) => [s.id, s.name, s.exportName])).toEqual([
      ['ui-button--primary', 'Primary', 'Primary'],
      ['ui-button--named', 'A named one', 'Named'],
      ['ui-button--legacy', 'Old name', 'Legacy'],
    ]);
  });

  it("makes ids from the index entry's meta id where it has one", () => {
    const stories = loadCsfModule({ default: { title: 'Example/Page', id: 'custom' }, LoggedIn: {} }, 'Example/Page', {}, 'custom');
    expect(stories.map((s) => s.id)).toEqual(['custom--logged-in']);
  });

  it("lists no story for the plugin's API export", () => {
    const mod = { default: { title: 'ui/Chip' }, Basic: {}, [API_EXPORT]: { props: [], inherited: [], ref: null } };
    expect(loadCsfModule(mod, 'ui/Chip').map((s) => s.exportName)).toEqual(['Basic']);
  });

  it('honors includeStories as a list', () => {
    const stories = loadCsfModule({ default: { title: 'ui/B', includeStories: ['Two'] }, One: {}, Two: {} }, AUTO_TITLE);
    expect(stories.map((s) => s.exportName)).toEqual(['Two']);
  });

  it('honors a sticky includeStories from each name\'s start, as the index does', () => {
    const module = { default: { title: 'ui/B', includeStories: /Example/y }, BadExample: {}, ExampleTwo: {}, Example: {} };
    expect(loadCsfModule(module, AUTO_TITLE).map((s) => s.exportName)).toEqual(['ExampleTwo', 'Example']);
  });

  it("titles its stories with the index's title, whatever the meta names", () => {
    const [bare] = loadCsfModule({ default: {}, A: {} }, 'ui/Auto');
    expect(bare?.title).toBe('ui/Auto');
    // The index reads the meta without running it; a title it could not read must not give the story a second id.
    const [computed] = loadCsfModule({ default: { title: ['ui', 'Computed'].join('/') }, A: {} }, 'ui/Auto');
    expect([computed?.title, computed?.id]).toEqual(['ui/Auto', 'ui-auto--a']);
  });

  it('builds config from merged args and argTypes', () => {
    const [story] = loadCsfModule(
      {
        default: {
          title: 'ui/Slider',
          args: { min: 0, max: 1, constraint: 'free', onInput: () => {} },
          argTypes: { constraint: { control: 'inline-radio', options: ['free', 'ordered'] } },
        },
        Pair: { args: { constraint: 'ordered' }, argTypes: { max: { control: false } } },
      },
      AUTO_TITLE,
    );
    expect(story?.config.defaults()).toEqual({ min: 0, max: 1, constraint: 'ordered' });
    expect(story?.config.nodes.max?.annotations).toEqual({ hidden: true });
    expect(story?.initialState).toBeNull();
  });

  it("deep-merges a story's argTypes over the meta's", () => {
    const [story] = loadCsfModule(
      {
        default: { title: 'ui/Font', args: { font: 'serif' }, argTypes: { font: { control: 'select', options: ['sans', 'serif'] } } },
        Described: { argTypes: { font: { description: 'x' } } },
      },
      AUTO_TITLE,
    );
    expect(story?.config.nodes.font).toMatchObject({ kind: 'enum' });
    expect(story?.config.nodes.font?.annotations).toEqual({
      options: [
        { value: 'sans', label: 'sans' },
        { value: 'serif', label: 'serif' },
      ],
      description: 'x',
      meta: { forgeChoice: { labels: ['sans', 'serif'], values: ['sans', 'serif'], escape: '~' } },
    });
  });

  it('passes no value for a control with no arg until config gives it one', () => {
    const renderFn = vi.fn((_args: Record<string, unknown>) => null);
    const [story] = loadCsfModule(
      { default: { title: 'ui/Slider', args: { min: 0 }, argTypes: { showStops: { control: 'boolean' } } }, A: { render: renderFn } },
      AUTO_TITLE,
    );
    if (!story) throw new Error('no story');
    show(story);
    expect(renderFn.mock.calls[0]?.[0]).toStrictEqual({ min: 0 });
    show(story, ctxFor(story, { config: { ...(story.config.defaults() as Record<string, unknown>), showStops: true } }));
    expect(renderFn.mock.calls[1]?.[0]).toStrictEqual({ min: 0, showStops: true });
  });

  it('renders with config merged over the args the schema omits', () => {
    const renderFn = vi.fn((args: Record<string, unknown>) => <p>{String(args.label)}</p>);
    const onClick = () => {};
    const [story] = loadCsfModule(
      { default: { title: 'ui/Button', args: { label: 'from args', onClick } }, Primary: { render: renderFn } },
      'ui/Button',
    );
    if (!story) throw new Error('no story');
    show(story, ctxFor(story, { config: { label: 'from config' }, globals: { theme: 'dark' } }));
    expect(screen.getByText('from config')).toBeInTheDocument();
    const [args, context] = renderFn.mock.calls[0] as unknown as [Record<string, unknown>, Record<string, unknown>];
    expect(args).toEqual({ label: 'from config', onClick });
    expect(context).toMatchObject({
      args,
      globals: { theme: 'dark' },
      title: 'ui/Button',
      name: 'Primary',
      id: 'ui-button--primary',
      viewMode: 'story',
    });
  });

  it('renders an arg holding a function with config over its sent part and the function put back', () => {
    const renderFn = vi.fn((_args: Record<string, unknown>) => null);
    const cancel = () => {};
    const [story] = loadCsfModule(
      { default: { title: 'ui/Job', args: { job: { done: 1, cancel } } }, A: { render: renderFn } },
      AUTO_TITLE,
    );
    if (!story) throw new Error('no story');
    expect(story.config.defaults()).toEqual({ job: { done: 1 } });
    show(story, ctxFor(story, { config: { job: { done: 7 } } }));
    expect(renderFn.mock.calls[0]?.[0]).toEqual({ job: { done: 7, cancel } });
  });

  it("renders the meta's component with args when neither story nor meta has a render", () => {
    const [story] = loadCsfModule({ default: { title: 'ui/Button', component: Button }, Primary: { args: { label: 'Go' } } }, AUTO_TITLE);
    if (!story) throw new Error('no story');
    show(story);
    expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument();
  });

  it('renders nothing, without throwing, when there is no render and no component', () => {
    const [story] = loadCsfModule({ default: { title: 'ui/Empty' }, Bare: {} }, AUTO_TITLE);
    if (!story) throw new Error('no story');
    const { container } = show(story);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders a CSF 2 function export, reading its hoisted annotations', () => {
    const Hoisted = Object.assign((args: { label: string }) => <Button label={args.label} />, {
      storyName: 'Hoisted story',
      args: { label: 'Hoisted' },
    });
    const [story] = loadCsfModule({ default: { title: 'ui/Button' }, Hoisted }, AUTO_TITLE);
    if (!story) throw new Error('no story');
    expect(story.name).toBe('Hoisted story');
    show(story);
    expect(screen.getByRole('button', { name: 'Hoisted' })).toBeInTheDocument();
  });

  it('nests decorators the way Storybook does', () => {
    // storybook 10.4.0 dist/_browser-chunks/chunk-SZQXB3JV.js:783-785 lists story, component, project decorators; :732 reduces so the first wraps innermost.
    const tag =
      (name: string) =>
      (Story: () => ReactNode): ReactNode => (
        <div data-testid={name}>
          <Story />
        </div>
      );
    const [story] = loadCsfModule(
      {
        default: { title: 'ui/Button', decorators: [tag('meta1'), tag('meta2')], render: () => <span>story</span> },
        Primary: { decorators: [tag('story1'), tag('story2')] },
      },
      AUTO_TITLE,
    );
    if (!story) throw new Error('no story');
    show(story);
    const chain: string[] = [];
    for (let el = screen.getByText('story').parentElement; el?.dataset.testid; el = el.parentElement) {
      chain.push(el.dataset.testid);
    }
    expect(chain).toEqual(['story1', 'story2', 'meta1', 'meta2']);
  });

  it('gives a decorator the CSF context and a Story it may call directly', () => {
    const seen: unknown[] = [];
    const decorator = (Story: () => ReactNode, context: { args: unknown }) => {
      seen.push(context.args);
      return <section>{Story()}</section>;
    };
    const [story] = loadCsfModule(
      { default: { title: 'ui/Button', component: Button, args: { label: 'Hi' } }, Primary: { decorators: decorator } },
      AUTO_TITLE,
    );
    if (!story) throw new Error('no story');
    show(story);
    expect(screen.getByRole('button', { name: 'Hi' }).parentElement?.tagName).toBe('SECTION');
    expect(seen[0]).toEqual({ label: 'Hi' });
  });

  it("keeps the story's component state across re-renders under a decorator", () => {
    const [story] = loadCsfModule(
      {
        default: {
          title: 'ui/Button',
          decorators: [(Story: () => ReactNode) => <main><Story /></main>],
          render: (args: { label: string }) => <Button label={args.label} />,
        },
        Primary: { args: { label: 'one' } },
      },
      AUTO_TITLE,
    );
    if (!story) throw new Error('no story');
    const view = show(story);
    const before = screen.getByRole('button', { name: 'one' });
    view.rerender(<Harness story={story} ctx={ctxFor(story, { config: { label: 'two' } })} />);
    expect(screen.getByRole('button', { name: 'two' })).toBe(before);
  });

  it('resolves layout, preferring the story, defaulting to padded', () => {
    const stories = loadCsfModule(
      {
        default: { title: 'ui/L', parameters: { layout: 'fullscreen' } },
        FromMeta: {},
        FromStory: { parameters: { layout: 'centered' } },
      },
      AUTO_TITLE,
    );
    expect(stories.map((s) => s.layout)).toEqual(['fullscreen', 'centered']);
    expect(loadCsfModule({ default: { title: 'ui/L' }, A: {} }, AUTO_TITLE)[0]?.layout).toBe('padded');
  });

  it('takes isolation only from the meta or story', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const project = { forge: { isolate: 'project reason' } };
      expect(loadCsfModule({ A: {}, B: {} }, AUTO_TITLE, project).map((s) => s.isolate)).toEqual([null, null]);
      expect(warn).toHaveBeenCalledTimes(1);
      const meta = { parameters: { forge: { isolate: 'meta reason' } } };
      const cleared = { parameters: { forge: { isolate: null } } };
      expect(loadCsfModule({ default: meta, A: {}, B: cleared }, AUTO_TITLE, project).map((s) => s.isolate))
        .toEqual(['meta reason', null]);
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });

  it('takes isolate from parameters.forge.isolate when it is a string', () => {
    const stories = loadCsfModule(
      {
        default: { title: 'ui/I', parameters: { forge: { isolate: 'meta reason' } } },
        FromMeta: {},
        FromStory: { parameters: { forge: { isolate: 'story reason' } } },
        NotAString: { parameters: { forge: { isolate: true } } },
      },
      AUTO_TITLE,
    );
    expect(stories.map((s) => s.isolate)).toEqual(['meta reason', 'story reason', null]);
    expect(loadCsfModule({ default: { title: 'ui/I' }, A: {} }, AUTO_TITLE)[0]?.isolate).toBeNull();
  });

  it('merges project parameters under the meta’s and the story’s', () => {
    const preview = { layout: 'centered', backgrounds: { default: 'dark', grid: true } };
    const stories = loadCsfModule(
      {
        default: { title: 'ui/P', parameters: { backgrounds: { default: 'light' } } },
        FromPreview: { render: (_args: unknown, context: { parameters: unknown }) => <p>{JSON.stringify(context.parameters)}</p> },
        FromStory: { parameters: { layout: 'fullscreen' } },
      },
      AUTO_TITLE,
      preview,
    );
    expect(stories.map((s) => s.layout)).toEqual(['centered', 'fullscreen']);
    render(<Harness story={stories[0]!} ctx={ctxFor(stories[0]!)} />);
    expect(JSON.parse(screen.getByText(/backgrounds/).textContent!)).toEqual({
      layout: 'centered',
      backgrounds: { default: 'light', grid: true },
    });
  });

  it('applies controls.matchers from the merged parameters, a story’s own matchers replacing the project’s', () => {
    const preview = { controls: { matchers: { color: /(background|color)$/i } } };
    const stories = loadCsfModule(
      {
        default: { title: 'ui/M', args: { backgroundColor: 'red' } },
        Matched: {},
        Unmatched: { parameters: { controls: { matchers: { color: /^never$/ } } } },
      },
      AUTO_TITLE,
      preview,
    );
    expect(stories.map((s) => (s.config.nodes as Record<string, { kind: string }>).backgroundColor?.kind)).toEqual([
      'color',
      'string',
    ]);
  });

  it("resolves a LabFit-shaped viewport global against the meta's options", () => {
    const VIEWPORTS = {
      wide: { name: '1280x800', styles: { width: '1280px', height: '800px' } },
      narrow: { name: '400x700', styles: { width: '400px', height: '700px' } },
    };
    const stories = loadCsfModule(
      {
        default: { title: 'labkit/Lab/Fit', parameters: { layout: 'fullscreen', viewport: { options: VIEWPORTS } } },
        FullscreenWide: { globals: { viewport: { value: 'wide', isRotated: false } } },
        Unknown: { globals: { viewport: { value: 'tablet' } } },
        None: {},
      },
      AUTO_TITLE,
    );
    expect(stories.map((s) => s.viewport)).toEqual([{ width: 1280, height: 800 }, null, null]);
  });

  it('runs play with the canvas, merged args, globals, and a pass-through step', async () => {
    const play = vi.fn(async (ctx: { step: (label: string, fn: () => Promise<void>) => Promise<void> }) => {
      await ctx.step('inner', async () => {
        order.push('stepped');
      });
    });
    const order: string[] = [];
    const [story] = loadCsfModule(
      { default: { title: 'ui/Button', args: { label: 'a', onClick: () => {} } }, Primary: { play } },
      AUTO_TITLE,
    );
    const canvasElement = document.createElement('div');
    await story?.play?.({ canvasElement, config: { label: 'b' }, globals: { theme: 'light' }, abortSignal: new AbortController().signal });
    expect(order).toEqual(['stepped']);
    expect(play.mock.calls[0]?.[0]).toMatchObject({
      canvasElement,
      args: { label: 'b', onClick: expect.any(Function) },
      globals: { theme: 'light' },
    });
  });

  it("sets the story's and meta's globals over the toolbar's, for render and play", async () => {
    const seen: unknown[] = [];
    const play = vi.fn();
    const [story] = loadCsfModule(
      {
        default: { title: 'ui/Button', globals: { mode: 'light', density: 'compact' } },
        Dark: { globals: { mode: 'dark' }, render: (_a: unknown, ctx: { globals: unknown }) => (seen.push(ctx.globals), null), play },
      },
      AUTO_TITLE,
    );
    expect(story?.globals).toEqual({ mode: 'dark', density: 'compact' });
    show(story!, ctxFor(story!, { globals: { mode: 'light', lang: 'fr' } }));
    expect(seen.at(-1)).toEqual({ mode: 'dark', density: 'compact', lang: 'fr' });
    await story?.play?.({ canvasElement: document.createElement('div'), config: {}, globals: { mode: 'light' }, abortSignal: new AbortController().signal });
    expect(play.mock.calls[0]?.[0]).toMatchObject({ globals: { mode: 'dark', density: 'compact' } });
  });

  it('has no play when the story and meta have none', () => {
    expect(loadCsfModule({ default: { title: 'ui/B' }, A: {} }, AUTO_TITLE)[0]?.play).toBeNull();
  });

  describe("argTypes read from the component's props", () => {
    const __forgeArgTypes = { disabled: { control: { type: 'boolean' } }, size: { options: ['sm', 'md'] } };
    const kinds = (story: LoadedStory | undefined) =>
      Object.fromEntries(
        Object.entries(story?.config.nodes ?? {}).map(([key, node]) => [key, (node as { kind: string }).kind]),
      );

    it('give a story with no args a control per prop, and are not a story themselves', () => {
      const stories = loadCsfModule({ default: {}, Plain: {}, __forgeArgTypes }, AUTO_TITLE);
      expect(stories.map((s) => s.exportName)).toEqual(['Plain']);
      expect(kinds(stories[0])).toEqual({ disabled: 'boolean', size: 'enum' });
      expect(stories[0]?.config.defaults()).toEqual({});
    });

    it("sit under the story's own argTypes", () => {
      const [story] = loadCsfModule(
        { default: { argTypes: { size: { options: ['xs'] }, disabled: { control: false } } }, Plain: {}, __forgeArgTypes },
        AUTO_TITLE,
      );
      expect(story?.config.nodes.size).toMatchObject({ kind: 'enum', annotations: { options: [{ value: 'xs' }] } });
      expect(story?.config.nodes.disabled).toBeUndefined();
    });

    it('stay hidden for a render that reads no args', () => {
      const [fixed, taking] = loadCsfModule(
        { default: {}, Fixed: { render: (/* static */) => null }, Taking: { render: (_args: unknown) => null }, __forgeArgTypes },
        AUTO_TITLE,
      );
      const story = fixed!;
      const config = story.config.defaults();
      show(story);
      expect(kinds(story)).toEqual({ disabled: 'boolean', size: 'enum' });
      expect(answerSchema(story.config, config).hidden).toEqual(['disabled', 'size']);
      const entry = { id: story.id, title: story.title, name: story.name, exportName: story.exportName, file: 'Fixed.stories.tsx' };
      const instrument = { name: story.id, config: story.config, initialState: () => null, render: () => null };
      expect(storyDossier({ entry, instrument, config }).args).toEqual([]);
      expect(kinds(taking)).toEqual({ disabled: 'boolean', size: 'enum' });
    });

    it.each([false, true])('reveals inferred controls when useArgs is called in a child (%s)', (inChild) => {
      function ReadArgs() {
        useArgs();
        return null;
      }
      function Parent() {
        return <ReadArgs />;
      }
      const [story] = loadCsfModule({
        A: { render: inChild ? Parent : ReadArgs, argTypes: { size: { if: { arg: 'disabled' } } } },
        __forgeArgTypes,
      }, AUTO_TITLE);
      const loaded = story!;
      const ctx = ctxFor(loaded);
      const stop = vi.fn();
      const off = loaded.answers!.subscribe(null, stop);
      const before = loaded.answers!.version(null);
      const copy = render(<StoryRoleContext.Provider value="copy"><Harness story={loaded} ctx={ctx} /></StoryRoleContext.Provider>);
      expect(loaded.answers!.version(null)).toBe(before);
      copy.unmount();
      const mounted = show(loaded, ctx);
      expect(stop).toHaveBeenCalledTimes(1);
      expect(loaded.answers!.version(null)).not.toBe(before);
      expect(answerSchema(loaded.config, ctx.config).hidden).toEqual(['size']);
      expect(answerSchema(loaded.config, { disabled: true }).hidden).toEqual([]);
      mounted.unmount();
      expect(answerSchema(loaded.config, ctx.config).hidden).toEqual(['disabled', 'size']);
      off();
    });

    it('are kept for a render whose args are a default or a rest parameter', () => {
      const stories = loadCsfModule(
        {
          default: {},
          Defaulted: { render: (/* default */ args: Record<string, unknown> = {} /* args */) => (args ? null : null) },
          Rest: { render: (...a: unknown[]) => (a ? null : null) },
          Method: { render(args: unknown = {}) { return args ? null : null; } },
          __forgeArgTypes,
        },
        AUTO_TITLE,
      );
      for (const story of stories) expect(kinds(story)).toEqual({ disabled: 'boolean', size: 'enum' });
    });
  });
});
