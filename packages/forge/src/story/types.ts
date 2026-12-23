import type { ConfigSchema } from '@weasel-js/labkit/config';
import type { ComponentType, JSXElementConstructor, ReactNode } from 'react';
import type { StoryGlobals, StoryLayout, StoryViewport } from '../protocol/messages.ts';
import type { TimelineSpec } from '../timeline/types.ts';
import type { ForgeKey } from './forgeKeys.ts';

/** What a story's `render` and its decorators receive: the trial's config and state, the globals in force, and the
 *  story's own title and name. */
export interface StoryContext<C = unknown, S = unknown> {
  config: C;
  setConfig: (path: string, value: unknown) => void;
  state: S;
  setState: (next: S | ((prev: S) => S)) => void;
  globals: StoryGlobals;
  title: string;
  name: string;
}

/** What a story's `play` receives. `canvasElement` is the element the story rendered into. */
export interface PlayContext<C = unknown> {
  canvasElement: HTMLElement;
  config: C;
  globals: StoryGlobals;
}

/** Wraps a story: `story()` renders what it wraps, and the decorator returns that inside whatever it adds. */
export type Decorator = (story: () => ReactNode, ctx: StoryContext) => ReactNode;

/** What `meta()` takes: settings every story in the file shares. */
export interface MetaSpec {
  title?: string;
  /** What the file's story ids are made from in place of `title`, as Storybook's meta `id`. Read from the source, so
   *  it must be a string literal, inline or in a top-level `const`. */
  id?: string;
  /** The component the file's stories show, whose dependencies, history and API its index page lists. Read from the
   *  source; without it, the import the title's last segment names stands in. */
  component?: JSXElementConstructor<never>;
  decorators?: Decorator[];
  layout?: StoryLayout;
  /** Renders this story in its own frame document, for a reason the value states. The default is the workshop document. */
  isolate?: string;
  /** The component's own index page, in place of the generated one. A CSF file sets `parameters.forge.index`. */
  index?: IndexRender;
  /** As CSF's meta `tags`; `'gallery'` marks a catalog or showcase rather than one component, and `'lab'` a whole
   *  screen for exercising one rather than a specimen of it. Read from the source, so each must be a string literal, inline or in a top-level `const`. */
  tags?: readonly string[];
  /** Gives every story in the file a playhead and a transport, unless the story declares its own. */
  timeline?: TimelineSpec | ((config: Record<string, unknown>) => TimelineSpec);
}

/** What an index page is given: its component's stories, and the parts the generated page is built from. */
export interface IndexContext {
  title: string;
  /** The JSDoc above the file's meta, if any. */
  description?: string;
  /** In file order. */
  stories: readonly LoadedStory[];
  globals: StoryGlobals;
  /** One story, interactive, at its defaults with `config` over them. An isolated story shows its reason and a link
   *  to it instead, here and in `Variants`. */
  Story: ComponentType<IndexStoryProps>;
  /** One story rendered once per value of each of its boolean and enum controls, the rest at their defaults. */
  Variants: ComponentType<{ story: LoadedStory }>;
  /** The whole generated page. */
  DefaultIndex: ComponentType;
  /** The listed components this one uses and those that use it, as the generated page shows them. */
  Dependencies: ComponentType;
  /** The release the component first shipped in and when its source was created and last changed, as the generated
   *  page shows them. */
  History: ComponentType;
  /** The component's props and what its `ref` exposes, as the generated page shows them beside its stories. */
  Api: ComponentType;
  /** Whether every story of the component is tagged `gallery`, by its meta or itself. */
  gallery: boolean;
  /** Shows story `id` in this page's trial in its place. */
  open: (id: string) => void;
}

/** Props for `IndexContext.Story`. */
export interface IndexStoryProps {
  story: LoadedStory;
  /** Merged over the story's defaults; nested groups merge rather than replace. */
  config?: Record<string, unknown>;
  /** Shown under the story. */
  label?: string;
}

/** A custom index page for a component, given as `MetaSpec.index`. */
export type IndexRender = (ctx: IndexContext) => ReactNode;

interface StoryFields<C, S> {
  name?: string;
  /** The story's controls. Its top level may not declare `$globals` or `$playhead`, which forge keeps for itself. */
  config?: ConfigSchema<C>;
  /** The state a trial of this story opens on, from its config; without it the state is `null`. */
  initialState?: (config: C) => S;
  render: (ctx: StoryContext<C, S>) => ReactNode;
  decorators?: Decorator[];
  layout?: StoryLayout;
  viewport?: StoryViewport;
  /** Renders this story in its own frame document, for a reason the value states. The default is the workshop document. */
  isolate?: string;
  play?: (ctx: PlayContext<C>) => void | Promise<void>;
  /** Added to the meta's `tags`; `'!tag'` drops one. Read from the source, so each must be a string literal, inline or in a top-level `const`. */
  tags?: readonly string[];
  /** Gives the story a playhead, which it reads with `usePlayhead` or `useTimeline`, and its trial a transport. A
   *  function is handed the trial's config, for a span that follows a control. */
  timeline?: TimelineSpec | ((config: C) => TimelineSpec);
}

/** `Field`, optional where `Absent`, the value a story gets without it, is one `Promised` admits. The optional form is
 *  never `unknown`: an intersection that collapsed to `StoryFields` would print that name in a declaration file. */
type Supplying<Promised, Absent, Field> = [Absent] extends [Promised] ? Partial<Field> : Field;

/** Refuses a `config` with a top-level key forge owns, which the workshop would strip before `render`. */
type Unreserved<C> = [Extract<keyof C, ForgeKey>] extends [never] ? unknown : { config: never };

/**
 * What `story()` takes. `config` declares the story's controls; `initialState` seeds its state from the config. A
 * story without them gets `{}` and `null`, so each may be omitted only where `C` or `S` allows that.
 */
export type StorySpec<C = Record<string, never>, S = null> = StoryFields<C, S>
  & Supplying<C, Record<never, never>, { config: ConfigSchema<C> }>
  & Supplying<S, null, { initialState: (config: C) => S }>
  & Unreserved<C>;

/** labkit's `AnswerSource`, which answers for trial `null` too: a story rendered outside a lab. */
export interface StoryAnswers {
  subscribe(trialId: string | null, listener: () => void): () => void;
  version(trialId: string | null): unknown;
  setGlobals?(trialId: string | null, globals: StoryGlobals | undefined): void;
}

/** One story, normalized — what both the native and CSF loaders produce. */
export interface LoadedStory {
  id: string;
  title: string;
  name: string;
  exportName: string;
  config: ConfigSchema<unknown>;
  initialState: ((config: unknown) => unknown) | null;
  render: (ctx: StoryContext) => ReactNode;
  /** Innermost first: the story's own, then the meta's. Global decorators are added by the frame. */
  decorators: Decorator[];
  layout: StoryLayout;
  viewport: StoryViewport | null;
  isolate: string | null;
  /** Globals the story sets for itself, over whatever the toolbar sets: a CSF story's and its meta's `globals`. */
  globals?: StoryGlobals;
  play: ((ctx: PlayContext) => void | Promise<void>) | null;
  /** The timeline the story declares, for a config and the trial asking, which is `null` or absent outside a lab;
   *  null when it declares none. */
  timeline: ((config: unknown, trialId?: string | null) => TimelineSpec | null) | null;
  /** Says when the story's schema answers differently for a trial under the same config, as a CSF story's `showIf`
   *  does once `updateArgs` keeps an arg in its frame. An isolated story's frame asks it for trial `null`. */
  answers?: StoryAnswers;
}

/** One story as the index knows it, before its module is loaded. */
export interface IndexEntry {
  id: string;
  title: string;
  name: string;
  exportName: string;
  /** Absolute path of the story file. */
  file: string;
  /** The meta's own `id`, read statically, which the file's story ids are made from in place of `title`. */
  metaId?: string;
  /** The JSDoc written above this story's export, if any. */
  description?: string;
  /** The JSDoc written above the file's meta, if any. */
  componentDescription?: string;
  /** The identifier the meta's `component` names, if it names one. */
  componentName?: string;
  /** Read statically from the source; a story with it renders in its own frame. */
  isolate?: string;
  /** A native story's `viewport`, when the source writes both sides as number literals. */
  viewport?: StoryViewport;
  /** The story's tags, read statically from the source: its meta's and its own. An index page's are those every
   *  story of its component carries. */
  tags?: string[];
}

/** When a component's source file was written and released, read from git. */
export interface ComponentHistory {
  /** When the file was first committed, as an ISO date. A rename does not reset it. */
  created: string;
  /** When the file was last committed, as an ISO date. */
  modified: string;
  /** The first release holding the file, from the nearest tag after it was added; null while no release does. */
  introduced: string | null;
  /** The first release holding the file's last change; null while no release does. */
  modifiedIn: string | null;
}

/** One component's place in the component graph. Every list holds story titles, sorted. */
export interface ComponentNode {
  /** The file declaring the component, relative to the vite root; null when forge could not find one. */
  source: string | null;
  /** The listed components its own source imports. */
  uses: string[];
  /** The listed components whose own source imports it. */
  usedBy: string[];
  /** Absent for a source file git has never committed, and outside a repository. */
  history?: ComponentHistory;
}

/** The component graph the vite plugin derives from source, by story title. A gallery has no entry. */
export type ComponentGraph = Record<string, ComponentNode>;
