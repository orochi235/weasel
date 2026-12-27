/** Dispatch records made the way a canvas makes them: a scenario's bindings and one input, put through a dispatcher. */
import type { DispatchRecord } from '@weasel-js/core/routing';
import type { InputEvent } from '@weasel-js/gestures';
import { DEFAULT_MODES, activeModeOf } from '@weasel-js/modes';
import {
  buildRuleCtx, createDispatcher, createDispatchTrace, createKeymapStack, type Action, type Contribution, type DepRegistry,
  type Dispatcher, type DispatcherContext,
} from '@weasel-js/routing';

type Mods = Partial<Record<'alt' | 'ctrl' | 'meta' | 'shift', boolean>>;

const modKeys = ({ alt = false, ctrl = false, meta = false, shift = false }: Mods = {}) =>
  ({ altKey: alt, ctrlKey: ctrl, metaKey: meta, shiftKey: shift });

export const pressKey = (key: string, mods?: Mods): InputEvent => ({ kind: 'key', key, ...modKeys(mods) });

/** A press past the drag threshold at a world point, on `on`. */
export const dragFrom = (
  x: number, y: number, on: Pick<InputEvent & { kind: 'pointerdown' }, 'bodyTarget' | 'affordance'>,
): InputEvent => ({ kind: 'pointerdown', x, y, ...on, ...modKeys() });

export const hoverAt = (x: number, y: number): InputEvent => ({ kind: 'hover', phase: 'move', x, y, ...modKeys() } as InputEvent);

/** What a canvas has registered, and the state it is in, as one input arrives. */
export interface Scenario {
  actions: readonly Action[];
  /** Tools and contributions, in registration order. */
  entries?: readonly Contribution<never>[];
  activeTool?: string;
  mode?: string;
  editingAnchors?: boolean;
  viewId?: string | null;
  deps?: Readonly<Record<string, unknown>>;
  /** The keymap open, by its entry's id. */
  keymap?: string;
}

function contextOf(s: Scenario): DispatcherContext {
  const keymaps = createKeymapStack();
  if (s.keymap !== undefined) keymaps.push(s.keymap, s.keymap);
  const mode = activeModeOf(DEFAULT_MODES.find((m) => m.id === (s.mode ?? 'normal'))!);
  const deps = new Map(Object.entries(s.deps ?? {}));
  return {
    actions: { list: () => [...s.actions] },
    depRegistry: { register: () => () => {}, get: (name: string) => deps.get(name) } as unknown as DepRegistry,
    activeToolId: s.activeTool ?? null,
    hotkeyStack: [],
    entriesById: new Map((s.entries ?? []).map((e) => [e.id, e as Contribution<unknown>])),
    apple: false,
    viewId: s.viewId ?? null,
    keymaps,
    getRuleCtx: () => buildRuleCtx({
      focused: true, selection: [], multiActive: false, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      action: { kind: null, id: null }, hover: null, mode: mode.id, allowedCapabilities: mode.allowedCapabilities,
      editingAnchors: s.editingAnchors ?? false,
    }),
  };
}

/** The record `input` leaves in the trace, stamped `ts`. */
export function dispatched(ts: number, scenario: Scenario, input: InputEvent): DispatchRecord {
  const trace = createDispatchTrace(1, true);
  createDispatcher().handleInput(input, { ...contextOf(scenario), trace });
  const record = trace.since(0).entries.at(-1);
  if (record?.kind !== 'dispatch') throw new Error('the input left no dispatch record');
  return { ...record, ts };
}

/** What `input` would do, asked without invoking anything, after `before` was dispatched. */
export function predicted(ts: number, scenario: Scenario, input: InputEvent, before: readonly InputEvent[] = []): DispatchRecord {
  const dispatcher: Dispatcher = createDispatcher();
  const ctx = contextOf(scenario);
  for (const event of before) dispatcher.handleInput(event, ctx);
  return { ...dispatcher.explain(input, ctx), ts };
}
