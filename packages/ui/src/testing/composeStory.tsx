import { createElement, useState, type ComponentType, type ReactNode } from 'react';
import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { storyId, storyName } from './storyIds';

// A story module's stories as components a test can render outside forge: a CSF story on its args, a native one on
// its config's defaults. Forge's CSF loader passes decorators a Story that reads context when called.
// Here Story() must also work when a decorator calls it conditionally.

type Ctx = Record<string, unknown>;
type CsfRender = (args: Ctx, ctx: Ctx) => ReactNode;
type CsfDecorator = (Story: ComponentType, ctx: Ctx) => ReactNode;
interface Csf {
  name?: string;
  storyName?: string;
  title?: string;
  id?: string;
  args?: Ctx;
  parameters?: Ctx;
  globals?: Ctx;
  includeStories?: string[] | RegExp;
  excludeStories?: string[] | RegExp;
  render?: CsfRender;
  decorators?: CsfDecorator | CsfDecorator[];
  component?: ComponentType<Ctx>;
}
type NativeDecorator = (story: () => ReactNode, ctx: Ctx) => ReactNode;
interface Native {
  name?: string;
  config?: { defaults(): unknown };
  initialState?: (config: unknown) => unknown;
  render: (ctx: Ctx) => ReactNode;
  decorators?: NativeDecorator[];
}

const NATIVE = Symbol.for('weaselforge.native');
const isNative = (value: unknown, kind: 'meta' | 'story'): boolean =>
  !!value && typeof value === 'object' && (value as Record<symbol, unknown>)[NATIVE] === kind;
const matches = (key: string, filter: string[] | RegExp) =>
  Array.isArray(filter) ? filter.includes(key) : new RegExp(filter.source, filter.flags.replaceAll('g', '')).test(key);

/** Storybook's `combineParameters`: plain objects merge deeply, anything else but `undefined` is replaced. */
function combine(...sources: (Ctx | undefined)[]): Ctx {
  const out: Ctx = {};
  for (const source of sources) {
    for (const [key, value] of Object.entries(source ?? {})) {
      if (value === undefined) continue;
      const held = getOwn(out, key);
      setOwn(out, key, isPlainObject(value) && isPlainObject(held) ? combine(held, value) : value);
    }
  }
  return out;
}

/** Storybook's `deleteUndefined`, which forge applies to a story's args. */
const withoutUndefined = (args: Ctx): Ctx => Object.fromEntries(Object.entries(args).filter(([, value]) => value !== undefined));

const asArray = <T,>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

/** A CSF story as forge draws it: its render (or the meta's component, or nothing) inside its decorators, then the meta's. */
function csf(meta: Csf, spec: Csf, exportName: string): ComponentType {
  const args = withoutUndefined({ ...meta.args, ...spec.args });
  const name = spec.name || spec.storyName || storyName(exportName);
  const globals = { ...meta.globals, ...spec.globals };
  const parameters = combine(meta.parameters, spec.parameters);
  const ctx = { args, globals, parameters, title: meta.title ?? '', name, id: storyId(meta.id ?? meta.title ?? '', exportName), viewMode: 'story' };
  const component = meta.component;
  const draw = spec.render ?? meta.render ?? (component ? (a: Ctx) => createElement(component, a) : () => null);
  // Each layer is a component of its own, and `Story()` hands back an element of the one inside, so a decorator that
  // calls it, conditionally or not, never runs the story's hooks in its own.
  let inner: ComponentType = () => draw(args, ctx);
  for (const decorate of [...asArray(spec.decorators), ...asArray(meta.decorators)]) {
    const wrapped = inner;
    // biome-ignore lint/correctness/noComponentHookFactories: one per decorator, made once per story as forge's loader does
    const Story = (): ReactNode => createElement(wrapped);
    inner = (): ReactNode => decorate(Story, ctx);
  }
  return inner;
}

/** `config` with the value at the steps of a path replaced, as a trial's `setConfig` writes one: the whole config at no
 *  steps, and a list's entry by its index. */
function withValueAt(config: unknown, [key, ...rest]: string[], value: unknown): unknown {
  if (key === undefined) return value;
  if (Array.isArray(config) && /^(0|[1-9]\d*)$/.test(key)) {
    const list = [...config];
    list[Number(key)] = withValueAt(config[Number(key)], rest, value);
    return list;
  }
  const out: Ctx = isPlainObject(config) ? { ...config } : {};
  setOwn(out, key, withValueAt(getOwn(out, key), rest, value));
  return out;
}

/** A native story's render as a component of its own, as forge's frame draws it: below its decorators' providers,
 *  with hooks apart from theirs. */
function RenderStory({ render, ctx }: { render: Native['render']; ctx: Ctx }): ReactNode {
  return render(ctx);
}

/** A native story on its config's defaults, holding its config and state as a trial would. */
function native(meta: { title?: string; decorators?: NativeDecorator[] }, spec: Native, exportName: string): ComponentType {
  const name = spec.name || storyName(exportName);
  const title = meta.title ?? '';
  // biome-ignore lint/correctness/noComponentHookFactories: one trial component per story, as forge's loader makes one
  return function Trial() {
    const [config, setWhole] = useState(() => spec.config?.defaults() ?? {});
    const [state, setState] = useState(() => spec.initialState ? spec.initialState(config) : null);
    const setConfig = (path: string, value: unknown) => setWhole((prev) => withValueAt(prev, path === '' ? [] : path.split('.'), value));
    const ctx = { config, setConfig, state, setState, globals: {}, title, name };
    let inner: () => ReactNode = () => createElement(RenderStory, { render: spec.render, ctx });
    for (const decorate of [...(spec.decorators ?? []), ...(meta.decorators ?? [])]) {
      const wrapped = inner;
      inner = () => decorate(wrapped, ctx);
    }
    return inner();
  };
}

/** Exports forge's loader never takes as stories: the meta, the bundler's, and forge's own. */
const RESERVED = new Set(['default', '__namedExportsOrder', '__esModule', '__forgeArgTypes', '__forgeApi']);

/** Each story `mod` exports, by export name, chosen as forge's loader chooses them. */
export function storiesOf(mod: Record<string, unknown>): [string, ComponentType][] {
  const out: [string, ComponentType][] = [];
  if (isNative(mod.default, 'meta')) {
    const meta = mod.default as { title?: string; decorators?: NativeDecorator[] };
    for (const [name, value] of Object.entries(mod)) {
      if (name !== 'default' && isNative(value, 'story')) out.push([name, native(meta, value as Native, name)]);
    }
    return out;
  }
  const meta = (mod.default ?? {}) as Csf;
  for (const [name, value] of Object.entries(mod)) {
    if (RESERVED.has(name) || !value) continue;
    if (meta.includeStories && !matches(name, meta.includeStories)) continue;
    if (meta.excludeStories && matches(name, meta.excludeStories)) continue;
    if (typeof value !== 'function' && typeof value !== 'object') continue;
    // A CSF 2 function export hoists its annotations onto itself.
    const spec: Csf = typeof value === 'function' ? { ...value, render: value as CsfRender } : (value as Csf);
    out.push([name, csf(meta, spec, name)]);
  }
  return out;
}
