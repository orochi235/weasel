import { useEffect } from 'react';
import { defaultToolOf, type ModeDefinition, type ModeRegistry } from '@weasel-js/modes';
import { useLatest } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';

/** What {@link useModeDefaultTool} reads and writes of the tools. */
export interface ModeDefaultToolTarget {
  /** The tool holding the active slot now, read live: a mode entered and left in one event moves the slot twice
   *  before React renders either. */
  current(): string | null;
  /** What stands for the active slot now, the same for every canvas sharing it. */
  slot(): object;
  /** The tool the canvas starts on, which `current` may not show yet on the render that mounts it. */
  initial: string | null;
  setActive(id: string | null): void;
  /** Whether `setActive` takes `id`. */
  has(id: string): boolean;
}

/** The mode a slot is in, the tool active as it entered, and the tool its default tool took the slot from: undefined
 *  while the mode has activated none, and other than `from` when the default registered late. */
interface Entered {
  mode: ModeDefinition;
  from: string | null;
  displaced: string | null | undefined;
}

/** One active-tool slot following one mode registry, for every canvas sharing both: the first told of a change enters
 *  or leaves the mode, and the rest find it done. */
interface Following {
  entered: Entered | null;
  /** The canvases following, each naming its tools as last rendered. */
  readonly canvases: Set<{ readonly current: ModeDefaultToolTarget }>;
}

const followingsOf = createPart((_slot: object) => createPart(
  (_modes: ModeRegistry): Following => ({ entered: null, canvases: new Set() }),
));

/** Make `id` active through a canvas that holds it. */
function activate({ canvases }: Following, id: string | null, now: string | null): void {
  if (id === now) return;
  for (const { current: tools } of canvases) if (id === null || tools.has(id)) return tools.setActive(id);
}

const heldBy = ({ canvases }: Following) => (id: string): boolean => [...canvases].some((c) => c.current.has(id));

/** The tool leaving the mode `following` is in goes back to, or undefined to leave the slot as it is. */
function restoreOf(following: Following): string | null | undefined {
  const { entered } = following;
  if (!entered || entered.displaced === undefined) return undefined;
  const held = heldBy(following);
  return [entered.from, entered.displaced].find((id) => id === null || held(id));
}

function enter(
  following: Following, mode: ModeDefinition, from: string | null, now: string | null, displaced: string | null = from,
): void {
  const target = defaultToolOf(mode, heldBy(following));
  following.entered = { mode, from, displaced: target === null ? undefined : displaced };
  activate(following, target ?? from, now);
}

/** Bring `following` to `mode` from the tool `now` active; `initial` is the one a slot not yet seeded starts on. */
function follow(following: Following, mode: ModeDefinition, now: string | null, initial: string | null = null): void {
  const { entered } = following;
  if (entered?.mode === mode) {
    // Entered before its default tool registered: activate it now that it has.
    if (entered.displaced === undefined && defaultToolOf(mode, heldBy(following)) !== null) {
      enter(following, mode, entered.from, now, now ?? initial);
    }
    return;
  }
  const back = restoreOf(following);
  enter(following, mode, back !== undefined ? back : now ?? initial, now);
}

/**
 * Follows `modes` with the active tool: entering a mode that names a
 * `defaultTool` activates it, and leaving that mode restores the tool active
 * at entry, or the one the default tool replaced if that is gone. A mode already active when this mounts counts as entered then, and a default tool that registers after
 * its mode was entered is activated as it registers. Canvases sharing the active slot and `modes` follow as one, with
 * the tools of them all; the last to unmount, or to lose `modes`, leaves the mode it was in.
 */
export function useModeDefaultTool(modes: ModeRegistry | undefined, tools: ModeDefaultToolTarget): void {
  const canvas = useLatest(tools);
  const { has, slot } = tools;
  useEffect(() => {
    if (!modes) return;
    const joined = new Set<Following>();
    const now = (): string | null => canvas.current.current();
    const sync = (initial?: string | null): void => {
      const following = followingsOf(slot())(modes);
      following.canvases.add(canvas);
      joined.add(following);
      follow(following, modes.current(), now(), initial);
    };
    sync(canvas.current.initial);
    const off = modes.subscribe(() => sync());
    return () => {
      off();
      const here = followingsOf(slot())(modes);
      for (const following of joined) {
        if (following.canvases.size === 1) {
          const back = following === here ? restoreOf(following) : undefined;
          following.entered = null;
          if (back !== undefined) activate(following, back, now());
        }
        following.canvases.delete(canvas);
      }
    };
  }, [modes, canvas, slot]);
  // The canvas's tools changed: one may be the default of the mode already entered.
  useEffect(() => {
    if (modes) follow(followingsOf(slot())(modes), modes.current(), canvas.current.current());
  }, [modes, canvas, slot, has]);
}
