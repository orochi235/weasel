/**
 * The CSF surface forge reads, as types a story file can annotate itself with.
 *
 * Component Story Format is a plain-module convention — a default export of
 * meta, one named export per story — and forge's loader (`loadCsfModule`)
 * implements it directly. These types are that loader's `Annotations`
 * interface made public, so a CSF file is typed by the tool that runs it.
 *
 * They are deliberately narrower than Storybook's: what is here is what forge
 * reads. A field forge ignores is a field a story should not be writing.
 */
import type { ComponentType, ReactNode } from 'react';
import type { StoryGlobals } from '../protocol/messages';
import type { ArgType } from './argsToSchema';

/** The props a story's args describe: a component type resolves to its props,
 *  and a bare props type stands for itself. */
export type ArgsOf<T> = T extends ComponentType<infer P> ? P : T;

/** What a `render`, `decorators` entry or `play` is handed alongside the args. */
export interface CsfStoryContext {
  args: Record<string, unknown>;
  globals: StoryGlobals;
  parameters: Record<string, unknown>;
  title: string;
  name: string;
  id: string;
  viewMode: 'story';
}

/** Groups a play function's steps for reporting: a failure inside one is led by its label. Once the play's
 *  `abortSignal` has aborted, a step rejects with its reason and does not run. */
export type CsfStep = (label: string, fn: () => void | Promise<void>) => Promise<void>;

/** What a `play` is handed: the story context, the element the story mounted
 *  into, `step`, and the run's `abortSignal`. */
export interface CsfPlayContext extends CsfStoryContext {
  canvasElement: HTMLElement;
  step: CsfStep;
  /** Aborts once the run is over: another story run started, the story threw while rendering, or the test ended. A
   *  play that ignores it runs on, and one that queries the whole document can then act on the next story. */
  abortSignal: AbortSignal;
}

/** Wraps a story. `Story` renders whatever it wraps — the next decorator in,
 *  or the story itself. */
export type CsfDecorator = (Story: ComponentType, context: CsfStoryContext) => ReactNode;

/** Fields a meta and a story both accept. A story's value wins. */
export interface CsfShared<T> {
  args?: Partial<ArgsOf<T>>;
  argTypes?: Partial<Record<keyof ArgsOf<T> & string, ArgType>> & Record<string, ArgType>;
  parameters?: Record<string, unknown>;
  /** Globals set over the toolbar's while this story shows, as Storybook 9's per-story globals. A story's win over its meta's. */
  globals?: Record<string, unknown>;
  decorators?: CsfDecorator | CsfDecorator[];
  render?: (args: ArgsOf<T>, context: CsfStoryContext) => ReactNode;
  play?: (context: CsfPlayContext) => void | Promise<void>;
  /** A story carries its meta's tags and its own; `'!tag'` drops one. `'gallery'` marks a catalog or showcase, and
   *  on a meta, a whole file of them. Read from the source, so each must be a string literal, inline or in a top-level `const`. */
  tags?: string[];
}

/** A CSF file's default export: what its stories share, and where they sit in
 *  the sidebar. */
export interface Meta<T = unknown> extends CsfShared<T> {
  /** Sidebar path, `/`-separated. Derived from the file's location when omitted. */
  title?: string;
  /** What the file's story ids are made from in place of `title`, as in Storybook. Read from the source, so it must
   *  be a string literal, inline or in a top-level `const`. */
  id?: string;
  component?: ComponentType<ArgsOf<T>>;
  /** Named exports to index as stories. Everything not excluded, by default. */
  includeStories?: string[] | RegExp;
  excludeStories?: string[] | RegExp;
}

/** One story: a named export of a CSF file. */
export interface StoryObj<T = unknown> extends CsfShared<T> {
  /** Overrides the name derived from the export's identifier. */
  name?: string;
  /** Storybook's older spelling of `name`; forge reads both. */
  storyName?: string;
}
