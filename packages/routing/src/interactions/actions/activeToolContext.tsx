/**
 * ActiveToolContext — the currently active tool id and a hotkey stack (tools
 * held active temporarily, e.g. space-for-hand).
 *
 * The state hangs on the same scope tree as the actions and dep registries:
 * every canvas's input scope owns a tool of its own unless it joins a yoke,
 * and a provider above reads and writes the tool of the scope last used.
 */

import {
  createContext,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { ScopeNode } from './scopeNode';

/** One hold on a tool: the tool's id, and the key down through it as `KeyboardEvent.key` names it, `null` where no key
 *  made it. */
export interface HotkeyHold {
  readonly id: string;
  readonly key: string | null;
}

/** Which tool is active, plus the stack of tools temporarily held active by a
 *  hotkey (space-for-hand and the like). The dispatcher reads this to decide
 *  whose bindings are in scope. */
export interface ActiveToolContextValue {
  /** The focused tool's id, or `null` when no tool holds the active slot —
   *  a canvas can run on ambient bindings alone. */
  active: string | null;
  /** The tools held by a hotkey, the newest last; frozen, since `pushHotkey` and `popHotkey` are what change it. */
  hotkeyStack: readonly string[];
  /** The holds behind `hotkeyStack`, in its order, each with the key that made it; frozen. */
  hotkeyHolds: readonly HotkeyHold[];
  setActive(id: string | null): void;
  /** Hold `id` on top of the stack. `key` is the key held down for it (`KeyboardEvent.key`), which a modifier key's
   *  own gestures are then read with; leave it off for a hold no key makes. Returns a release removing this hold alone, wherever it then sits, so a release
   *  never takes a later hold of the same tool. */
  pushHotkey(id: string, key?: string): () => void;
  /**
   * Disengage a hotkey-held tool. With `id`, removes that tool's own entry
   * wherever it now sits — holds do not have to come up in the order they went
   * down, and popping the top would disengage a tool whose key is still held.
   * With no id, pops the top.
   */
  popHotkey(id?: string): void;
}

interface ToolState {
  active: string | null;
  hotkeyStack: string[];
  /** One per `hotkeyStack` entry, its own object, so a release finds its own hold among holds of one tool. */
  holds: HotkeyHold[];
}

const NO_TOOL: ToolState = { active: null, hotkeyStack: [], holds: [] };

function withoutHold(s: ToolState, i: number): ToolState {
  if (i < 0) return s;
  return { ...s, hotkeyStack: s.hotkeyStack.filter((_, j) => j !== i), holds: s.holds.filter((_, j) => j !== i) };
}

/**
 * One node of the tool tree. A node that `owns` a tool holds its state; one
 * that does not — a scope inside a yoke — reads and writes its yoke's.
 */
export class ToolNode extends ScopeNode<ToolNode> {
  private state: ToolState | null;
  private value: { from: ToolNode; state: ToolState; out: ActiveToolContextValue } | null = null;

  constructor(parent: ToolNode | null, descends: boolean, owns: boolean, initialActive: string | null) {
    super(parent, descends);
    // A new scope starts on the tool in effect around it, so a tool a
    // consumer seeded above a canvas before it mounted is not lost.
    this.state = owns
      ? { active: initialActive ?? parent?.owner().state?.active ?? null, hotkeyStack: [], holds: [] }
      : null;
  }

  /** The node whose tool a read here resolves to. */
  owner(): ToolNode {
    for (const n of this.start().chain()) if (n.state) return n;
    return this;
  }

  private update(next: (s: ToolState) => ToolState, owner: ToolNode = this.owner()): void {
    if (!owner.state) return;
    const updated = next(owner.state);
    if (updated === owner.state) return;
    owner.state = updated;
    owner.changed();
  }

  /** A stable value per owner and state, for `useSyncExternalStore`. */
  snapshot(): ActiveToolContextValue {
    const from = this.owner();
    const state = from.state ?? NO_TOOL;
    const cached = this.value;
    if (cached && cached.from === from && cached.state === state) return cached.out;
    const out: ActiveToolContextValue = {
      active: state.active,
      hotkeyStack: Object.freeze(state.hotkeyStack),
      hotkeyHolds: Object.freeze(state.holds),
      setActive: (id) => this.update((s) => (s.active === id ? s : { ...s, active: id })),
      pushHotkey: (id, key) => {
        const hold: HotkeyHold = Object.freeze({ id, key: key ?? null });
        // A descending node's owner moves with the active scope; the release goes to the one it was pushed onto.
        const pushedOn = this.owner();
        this.update((s) => ({ ...s, hotkeyStack: [...s.hotkeyStack, id], holds: [...s.holds, hold] }), pushedOn);
        return () => this.update((s) => withoutHold(s, s.holds.indexOf(hold)), pushedOn);
      },
      popHotkey: (id) =>
        this.update((s) => withoutHold(s, id === undefined ? s.hotkeyStack.length - 1 : s.hotkeyStack.lastIndexOf(id))),
    };
    this.value = { from, state, out };
    return out;
  }

  subscribe = (listener: () => void): (() => void) => this.tree.listeners.subscribe(listener);
}

const ActiveToolContext = createContext<ToolNode | null>(null);

/** @internal The context `<InputScope>` and `<Yoke>` provide a tool node through. */
export const ActiveToolNodeContext = ActiveToolContext;

/** Props for `<ActiveToolContextProvider>`. */
export interface ActiveToolContextProviderProps {
  children: ReactNode;
  /** Seeds the active slot, and wins over the first `useTools` call's
   *  `active`. Omitted, the slot starts empty and that call seeds it. */
  initialActive?: string | null;
}

/** Provides root active-tool state. Every canvas below has a tool of its own;
 *  reads and writes here reach the one last used. */
export function ActiveToolContextProvider({
  children,
  initialActive = null,
}: ActiveToolContextProviderProps) {
  const [node] = useState(() => new ToolNode(null, true, true, initialActive));
  return <ActiveToolContext.Provider value={node}>{children}</ActiveToolContext.Provider>;
}

function useNodeValue(node: ToolNode | null): ActiveToolContextValue | null {
  const subscribe = useMemo(() => node?.subscribe ?? NO_SUBSCRIBE, [node]);
  return useSyncExternalStore(
    subscribe,
    () => node?.snapshot() ?? null,
    () => node?.snapshot() ?? null,
  );
}

const NO_SUBSCRIBE = (): (() => void) => () => {};

/** The active-tool state in scope. Throws outside a provider; use
 *  `useOptionalActiveToolContext` where one is not guaranteed. */
export function useActiveToolContext(): ActiveToolContextValue {
  const value = useNodeValue(useContext(ActiveToolContext));
  if (value === null) {
    throw new Error(
      'useActiveToolContext: no ActiveToolContextProvider in scope. Wrap your tree with <ActiveToolContextProvider> (typically inside <SceneCanvas>).',
    );
  }
  return value;
}

/**
 * Like `useActiveToolContext`, but returns `null` when no
 * `<ActiveToolContextProvider>` is in scope instead of throwing.
 */
export function useOptionalActiveToolContext(): ActiveToolContextValue | null {
  return useNodeValue(useContext(ActiveToolContext));
}

/** What an {@link ActiveToolScope} hands down, and whether it is a node of its own. */
interface HeldTool {
  own: boolean;
  node: ToolNode;
}

/**
 * Hands down the active-tool state in scope, or a root of its own under `isolate` and where none is in scope. Its
 * tree is the same element either way, so switching never remounts `children`; taking over from the state in
 * scope, its own starts on the tool then in effect.
 */
export function ActiveToolScope({ children, isolate = false }: { children: ReactNode; isolate?: boolean }) {
  const outer = useContext(ActiveToolContext);
  const own = isolate || outer === null;
  const rootOn = (tool: string | null): HeldTool => ({ own: true, node: new ToolNode(null, true, true, tool) });
  const [held, setHeld] = useState((): HeldTool => (own ? rootOn(null) : { own: false, node: outer }));
  let now = held;
  if (own && !held.own) now = rootOn(held.node.snapshot().active);
  else if (!own && held.node !== outer) now = { own: false, node: outer };
  if (now !== held) setHeld(now);
  return <ActiveToolContext.Provider value={now.node}>{children}</ActiveToolContext.Provider>;
}

/** Hands down the active-tool state in scope, or a root of its own where none is. */
export function ActiveToolContextProviderIfRoot({ children }: { children: ReactNode }) {
  return <ActiveToolScope>{children}</ActiveToolScope>;
}
