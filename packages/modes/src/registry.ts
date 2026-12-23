import { createReflectable, type Reflection } from '@weasel-js/registry';
import { frozen } from './frozen';
import { checkCapabilities, type AllowedCapabilities } from './capabilities';
import { allowedCapabilitiesOf, type ModeDefinition } from './modeDefinition';

/** Options for `createModeRegistry`: the modes to register and which one is
 *  active at startup. */
export interface CreateModeRegistryOptions {
  modes: readonly ModeDefinition[];
  initial: string;
}

/** The set of available modes and which one is active, to read: what everything that gates on a mode takes.
 *  Subscribers hear the active mode change. `getVersion` is a monotonic counter for
 *  render-cache invalidation. Unknown mode ids throw rather than being
 *  ignored. */
export interface ReadonlyModeRegistry {
  current(): ModeDefinition;
  /** Every registered mode, in registration order. */
  list(): readonly ModeDefinition[];
  byId(id: string): ModeDefinition;
  getVersion(): number;
  subscribe(listener: () => void): () => void;
  /** The registered modes keyed by id. Shares this registry's version, so it
   *  also advances when the active mode changes. */
  readonly reflection: Reflection<ModeDefinition>;
}

/** A {@link ReadonlyModeRegistry} whose holder also says which mode is active. */
export interface ModeRegistry extends ReadonlyModeRegistry {
  setMode(id: string): void;
}

/** Build a mode registry. Throws if two of `modes` share an id, if a mode's `allows` holds a malformed pattern, or if
 *  `initial` does not name one of them. Each definition is frozen, deeply and
 *  in place, as it is registered: what a mode allows changes only by
 *  registering a changed copy. */
export function createModeRegistry(opts: CreateModeRegistryOptions): ModeRegistry {
  const modes = createReflectable<ModeDefinition>({ name: 'modes' });
  const list: readonly ModeDefinition[] = Object.freeze(opts.modes.map(frozen));
  for (const m of list) {
    checkCapabilities('except' in m.allows ? m.allows.except : m.allows, `mode "${m.id}"`, true);
    if (modes.get(m.id)) throw new Error(`createModeRegistry: duplicate mode id "${m.id}"`);
    modes.set(m.id, m);
  }
  const initial = modes.get(opts.initial);
  if (!initial) throw new Error(`Initial mode "${opts.initial}" not in modes list`);

  let active: ModeDefinition = initial;

  return {
    current: () => active,
    list: () => list,
    setMode(id: string): void {
      const next = modes.get(id);
      if (!next) throw new Error(`Unknown mode id: ${id}`);
      if (next === active) return;
      active = next;
      modes.bump();
    },
    byId(id: string): ModeDefinition {
      const m = modes.get(id);
      if (!m) throw new Error(`Unknown mode id: ${id}`);
      return m;
    },
    getVersion: modes.getVersion,
    subscribe: modes.subscribe,
    reflection: modes.reflection,
  };
}

/** The active mode as a canvas gates on it: its id, and the capability tags
 *  a tool may carry to be usable in it — the mode's `allows` plus
 *  `IMPLICIT_CAPABILITIES`. The shape `<SceneCanvas modes>` gates on. */
export interface ActiveMode {
  id: string;
  allowedCapabilities: AllowedCapabilities;
}

/** A mode definition as a canvas gates on it. */
export function activeModeOf(mode: ModeDefinition): ActiveMode {
  return { id: mode.id, allowedCapabilities: allowedCapabilitiesOf(mode) };
}

/** A reader for the registry's active mode, as `<SceneCanvas modes>` builds
 *  one. It returns the same object until the mode changes. */
export function createActiveModeReader(registry: ReadonlyModeRegistry): () => ActiveMode {
  let cached: { version: number; value: ActiveMode } | null = null;
  return () => {
    const version = registry.getVersion();
    if (cached?.version !== version) cached = { version, value: activeModeOf(registry.current()) };
    return cached.value;
  };
}
