import {
  type ComponentType,
  createContext,
  createElement,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { DEFAULT_LAYOUT, type StoryGlobals, type StoryLayout, type StoryViewport } from '../protocol/messages';
import { regexFilter } from '../story/exportFilter';
import { storyId, storyNameFromExport } from '../story/ids';
import type { Decorator, LoadedStory, PlayContext, StoryContext } from '../story/types';
import {
  type ArgsScope,
  ArgsContext,
  appliedLocal,
  coverOf,
  createLocalsHolder,
  type LocalArgs,
  type LocalsHolder,
  StoryRoleContext,
} from './argsContext';
import { type ArgType, argChoices, argsToSchema, type ControlMatchers } from './argsToSchema';
import { isPlainObject } from '@weasel-js/core';
import { createGlobalAnswers } from './globalAnswers';
import { choiceLabel, restoreArg } from './choiceArgs';
import { getOwn, setOwn } from '@weasel-js/registry';
import { stepUnder } from './playSteps';
import { PROP_ARG_TYPES_EXPORT } from './propArgTypes';
import { RESERVED_CSF_EXPORTS } from './reservedExports';
import type { CsfPlayContext } from './types';
import { timelineOf } from '../timeline/declare';

type Args = Record<string, unknown>;
type CsfContext = {
  args: Args;
  globals: StoryGlobals;
  parameters: Record<string, unknown>;
  title: string;
  name: string;
  id: string;
  viewMode: 'story';
};
type CsfRender = (args: Args, context: CsfContext) => ReactNode;
type CsfDecorator = (Story: ComponentType, context: CsfContext) => ReactNode;
type CsfPlay = (context: CsfPlayContext) => void | Promise<void>;

interface Annotations {
  title?: string;
  name?: string;
  storyName?: string;
  component?: ComponentType<Args>;
  args?: Args;
  argTypes?: Record<string, ArgType>;
  parameters?: Record<string, unknown>;
  globals?: Record<string, unknown>;
  decorators?: CsfDecorator | CsfDecorator[];
  render?: CsfRender;
  play?: CsfPlay;
  includeStories?: string[] | RegExp;
  excludeStories?: string[] | RegExp;
}

const LAYOUTS: readonly StoryLayout[] = ['centered', 'padded', 'fullscreen'];

const asArray = <T,>(value: T | T[] | undefined): T[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

/** Storybook's `deleteUndefined`, which its args store applies after every update. */
const withoutUndefined = (args: Args): Args =>
  Object.fromEntries(Object.entries(args).filter(([, value]) => value !== undefined));

/** Storybook's `matches` from `isExportStory`. */
const matches = (key: string, filter: string[] | RegExp) =>
  Array.isArray(filter) ? filter.includes(key) : regexFilter(filter.source, filter.flags)(key);

/** Storybook's `combineParameters`: plain objects merge deeply, anything else is replaced. */
function combineParameters(...sources: (Record<string, unknown> | undefined)[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const source of sources) {
    for (const [key, value] of Object.entries(source ?? {})) {
      if (value === undefined) continue;
      const held = getOwn(out, key);
      setOwn(out, key, isPlainObject(value) && isPlainObject(held) ? combineParameters(held, value) : value);
    }
  }
  return out;
}

function resolveViewport(parameters: Record<string, unknown>, globals: Record<string, unknown>): StoryViewport | null {
  const selected = globals.viewport as { value?: string; isRotated?: boolean } | undefined;
  const options = (parameters.viewport as { options?: Record<string, { styles?: { width?: string; height?: string } }> } | undefined)
    ?.options;
  const styles = selected?.value && options ? getOwn(options, selected.value)?.styles : undefined;
  const px = (v: string | undefined) => (v && /^\d+(\.\d+)?px$/.test(v) ? Number.parseFloat(v) : Number.NaN);
  const width = px(styles?.width);
  const height = px(styles?.height);
  if (Number.isNaN(width) || Number.isNaN(height)) return null;
  return selected?.isRotated ? { width: height, height: width } : { width, height };
}

/** Whether `fn` declares a parameter. `length` stops at the first default or rest one, so a render written
 *  `(args = {}) =>` or `(...a) =>` counts none; its source still shows them. Unreadable source counts as taking args. */
function takesArgs(fn: (...args: never[]) => unknown): boolean {
  if (fn.length > 0) return true;
  let source: string;
  try {
    source = Function.prototype.toString.call(fn);
  } catch {
    return true;
  }
  const open = source.indexOf('(');
  return open === -1 || source.includes('[native code]') || !/^\((?:\s|\/\*(?:[^*]|\*(?!\/))*\*\/|\/\/[^\r\n]*)*\)/.test(source.slice(open));
}

const InnerStory = createContext<(() => ReactNode) | null>(null);

function Story(): ReactNode {
  return useContext(InnerStory)?.() ?? null;
}

function Call({ fn }: { fn: () => ReactNode }): ReactNode {
  return fn();
}

interface StoryLocals {
  story: string;
  local: LocalArgs;
  pending: Map<string, string[]>;
  reportArgsUse: ArgsScope['reportArgsUse'];
  setLocal: Dispatch<SetStateAction<LocalArgs>>;
}

const LocalArgsContext = createContext<StoryLocals | null>(null);

/** The outermost scope of a story holds its frame-local args, so its decorators and render share them. */
function Scoped({
  id,
  config,
  build,
  fn,
  holder,
}: {
  id: string;
  /** The trial's config, as `build`'s scope holds it. */
  config: Args;
  build: (local: StoryLocals) => [ArgsScope, CsfContext];
  fn: (context: CsfContext) => ReactNode;
  holder: LocalsHolder;
}): ReactNode {
  const outer = useContext(LocalArgsContext);
  const [local, setLocal] = useState<LocalArgs>({});
  const [pending] = useState(() => new Map<string, string[]>());
  const owns = outer?.story !== id;
  const previous = useRef(config);
  const role = useContext(StoryRoleContext);
  const reports = owns && role !== 'copy';
  const trialId = role === 'copy' ? null : role.trialId;
  const [render] = useState(() => ({}));
  const reportArgsUse = useCallback(() => {
    if (reports) holder.reportArgsUse(trialId, render);
  }, [reports, holder, trialId, render]);
  const shared = owns ? { story: id, local, pending, reportArgsUse, setLocal } : outer;
  useLayoutEffect(() => {
    if (reports) holder.report(trialId, render, local);
  }, [reports, trialId, render, local, holder]);
  useLayoutEffect(() => (reports ? () => holder.drop(trialId, render) : undefined), [reports, trialId, render, holder]);
  const [scope, context] = build(shared);
  const prune = shared.setLocal;
  useLayoutEffect(() => {
    if (!owns) return;
    for (const [key, writes] of pending) {
      const current = coverOf(getOwn(config, key));
      const at = writes.lastIndexOf(current);
      if (at === writes.length - 1 || (at < 0 && current !== coverOf(getOwn(previous.current, key)))) {
        pending.delete(key);
      }
      else if (at >= 0) pending.set(key, writes.slice(at + 1));
    }
    previous.current = config;
    prune((prev) => {
      let changed = false;
      const next: LocalArgs = {};
      for (const [key, held] of Object.entries(prev)) {
        const current = coverOf(getOwn(config, key));
        const { overlay } = held;
        const reset = overlay?.resetTo === current && !pending.has(key);
        const at = reset ? -1 : overlay?.covers.lastIndexOf(current) ?? -1;
        if (at === 0) setOwn(next, key, held);
        else {
          changed = true;
          if (overlay && at > 0) setOwn(next, key, { overlay: { ...overlay, covers: overlay.covers.slice(at) } });
        }
      }
      return changed ? next : prev;
    });
  }, [config, owns, pending, prune]);
  return createElement(
    LocalArgsContext.Provider,
    { value: shared },
    createElement(ArgsContext.Provider, { value: scope }, createElement(Call, { fn: () => fn(context) })),
  );
}

function implicitControls(
  inferred: Record<string, ArgType> | undefined, args: Args, explicit: Record<string, ArgType>,
): Record<string, ArgType> {
  return Object.fromEntries(Object.entries(inferred ?? {}).filter(([key]) => {
    const own = getOwn(explicit, key);
    return !Object.hasOwn(args, key) && own?.control === undefined && own?.options === undefined && own?.type === undefined;
  }));
}

function orderedExports(mod: Record<string, unknown>): [string, unknown][] {
  const entries = Object.entries(mod);
  const order = getOwn(mod, '__namedExportsOrder');
  if (!Array.isArray(order) || !Array.from(order).every((name) => typeof name === 'string')) return entries;
  const rank = new Map(order.map((name: string, index) => [name, index]));
  return entries.sort(([a], [b]) => (rank.get(a) ?? order.length) - (rank.get(b) ?? order.length));
}

function loadCsfStory(
  meta: Annotations,
  spec: Annotations,
  exportName: string,
  title: string,
  projectParameters: Record<string, unknown>,
  metaId: string | undefined,
  propArgTypes: Record<string, ArgType> | undefined,
): LoadedStory {
  const id = storyId(metaId ?? title, exportName);
  const name = spec.name || spec.storyName || storyNameFromExport(exportName);
  const args = { ...meta.args, ...spec.args };
  const parameters = combineParameters(projectParameters, meta.parameters, spec.parameters);
  const matchers = (parameters.controls as { matchers?: ControlMatchers } | undefined)?.matchers;
  const render = spec.render ?? meta.render;
  const explicit = combineParameters(meta.argTypes, spec.argTypes) as Record<string, ArgType>;
  const implicit = render && !takesArgs(render) ? implicitControls(propArgTypes, args, explicit) : undefined;
  const argTypes = combineParameters(implicit ?? propArgTypes, explicit) as Record<string, ArgType>;
  const holder = createLocalsHolder(implicit !== undefined && Object.keys(implicit).length > 0);
  const storyGlobals = { ...meta.globals, ...spec.globals };
  const globalAnswers = createGlobalAnswers(holder, storyGlobals);
  const config = argsToSchema(
    args, argTypes, isPlainObject(matchers) ? matchers : {},
    (config, trialId) => appliedLocal(holder.current(trialId), config),
    globalAnswers.read,
    implicit && ((key) => Object.hasOwn(implicit, key)
      ? (_config, asker) => holder.hasReadArgs(asker?.trialId ?? null)
      : undefined),
  );
  const choices = argChoices(argTypes);
  const defaults = config.defaults() as Args;
  const component = meta.component;
  const renderFn: CsfRender | undefined =
    render ?? (component ? (a) => createElement(component, a) : undefined);

  const withArgs = (config: Args): Args =>
    Object.fromEntries(
      Object.entries(withoutUndefined(config)).map(([key, held]) => [
        key, restoreArg(held, getOwn(choices, key), getOwn(args, key)),
      ]),
    );
  const csfContext = (config: unknown, globals: StoryGlobals, local: LocalArgs = {}): CsfContext => ({
    args: withoutUndefined({ ...args, ...withArgs(config as Args), ...appliedLocal(local, config as Args) }),
    globals: { ...globals, ...storyGlobals },
    parameters,
    title,
    name,
    id,
    viewMode: 'story',
  });
  const scoped = (ctx: StoryContext, fn: (context: CsfContext) => ReactNode): ReactNode =>
    createElement(Scoped, {
      id,
      config: ctx.config as Args,
      holder,
      build: ({ local, pending, reportArgsUse, setLocal }: StoryLocals): [ArgsScope, CsfContext] => {
        const context = csfContext(ctx.config, ctx.globals, local);
        const scope: ArgsScope = {
          args: context.args,
          config: ctx.config as Args,
          defaults,
          original: args,
          pending,
          reportArgsUse,
          encode: (key, value) => choiceLabel(getOwn(choices, key), value),
          setConfig: ctx.setConfig,
          setLocal,
        };
        return [scope, context];
      },
      fn,
    });

  const adapt =
    (decorator: CsfDecorator): Decorator =>
    (inner, ctx) =>
      createElement(
        InnerStory.Provider,
        { value: inner },
        scoped(ctx, (context) => decorator(Story, context)),
      );

  const layout = parameters.layout as StoryLayout | undefined;
  const forgeParams = parameters.forge as { timeline?: unknown } | undefined;
  const annotationForge = combineParameters(meta.parameters, spec.parameters).forge as { isolate?: unknown } | undefined;
  const isolate = annotationForge?.isolate;
  const play = spec.play ?? meta.play;

  return {
    id,
    title,
    name,
    exportName,
    config,
    initialState: null,
    render: (ctx) => {
      if (!renderFn) return null;
      return scoped(ctx, (context) => renderFn(context.args, context));
    },
    decorators: [...asArray(spec.decorators), ...asArray(meta.decorators)].map(adapt),
    layout: layout && LAYOUTS.includes(layout) ? layout : DEFAULT_LAYOUT,
    viewport: resolveViewport(parameters, storyGlobals),
    globals: storyGlobals,
    isolate: typeof isolate === 'string' ? isolate : null,
    play: play
      ? ({ canvasElement, config, globals, abortSignal }: PlayContext) =>
          play({ ...csfContext(config, globals, holder.current(null)), canvasElement, step: stepUnder(abortSignal), abortSignal })
      : null,
    timeline: timelineOf(forgeParams?.timeline, (config, trialId) => csfContext(config, {}, holder.current(trialId)).args),
    answers: globalAnswers,
  };
}

const warnedProjectIsolation = new WeakSet<object>();

/**
 * Normalizes a Component Story Format module. `title` is the index entry's, which wins over the meta's own: the
 * index reads the meta without running it and falls back to the auto title for one it cannot read, so taking the
 * meta's here would give one story two ids. `parameters` are the project's, under the meta's and each story's.
 */
export function loadCsfModule(
  mod: Record<string, unknown>,
  title: string,
  projectParameters: Record<string, unknown> = {},
  metaId?: string,
): LoadedStory[] {
  if ((projectParameters.forge as { isolate?: unknown } | undefined)?.isolate != null &&
      !warnedProjectIsolation.has(projectParameters)) {
    warnedProjectIsolation.add(projectParameters);
    console.warn('Forge ignores project-wide CSF isolation. Set parameters.forge.isolate on the meta or story.');
  }
  const meta = (isPlainObject(mod.default) ? mod.default : {}) as Annotations;
  const stories: LoadedStory[] = [];
  const propArgTypes = isPlainObject(mod[PROP_ARG_TYPES_EXPORT]) ? (mod[PROP_ARG_TYPES_EXPORT] as Record<string, ArgType>) : undefined;

  for (const [exportName, value] of orderedExports(mod)) {
    if (RESERVED_CSF_EXPORTS.has(exportName)) continue;
    if (meta.includeStories && !matches(exportName, meta.includeStories)) continue;
    if (meta.excludeStories && matches(exportName, meta.excludeStories)) continue;
    if (!value || (typeof value !== 'object' && typeof value !== 'function')) continue;

    // A CSF 2 function export hoists its annotations onto itself.
    const spec: Annotations = typeof value === 'function' ? { ...value, render: value as CsfRender } : (value as Annotations);
    stories.push(loadCsfStory(meta, spec, exportName, title, projectParameters, metaId, propArgTypes));
  }
  return stories;
}
