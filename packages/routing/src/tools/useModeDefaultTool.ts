import { useEffect, useRef } from 'react';
import { defaultToolOf, type ModeDefinition, type ReadonlyModeRegistry } from '@weasel-js/modes';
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

/** A mode left as the last canvas went: the tool active until then, and the one active after. */
interface Left {
  entered: Entered;
  active: string | null;
  after: string | null;
}

/** One active-tool slot following one mode registry, for every canvas sharing both: the first told of a change enters
 *  or leaves the mode, and the rest find it done. */
interface Following {
  entered: Entered | null;
  /** What the last canvas to go left behind, for one whose effect only re-ran to take up again. */
  left: Left | null;
  /** The canvases following, each naming its tools as last rendered. */
  readonly canvases: Set<{ readonly current: ModeDefaultToolTarget }>;
}

const followingsOf = createPart((_slot: object) => createPart(
  (_modes: ReadonlyModeRegistry): Following => ({ entered: null, left: null, canvases: new Set() }),
));

function holderOf({ canvases }: Following, id: string | null): ModeDefaultToolTarget | undefined {
  for (const { current: tools } of canvases) if (id === null || tools.has(id)) return tools;
  return undefined;
}

function activate(following: Following, id: string | null, now: string | null): void {
  if (id !== now) holderOf(following, id)?.setActive(id);
}

const heldBy = (following: Following) => (id: string): boolean => holderOf(following, id) !== undefined;

/** The active mode's default across the slot, including the caller before its effect joins. */
export function modeDefaultToolOf(
  slot: object, modes: ReadonlyModeRegistry, localHas: (id: string) => boolean,
): string | null {
  const following = followingsOf(slot)(modes);
  return defaultToolOf(modes.current(), (id) => localHas(id) || holderOf(following, id) !== undefined);
}

/** Activate the default through a canvas that holds it. */
export function activateSharedModeDefault(slot: object, modes: ReadonlyModeRegistry, id: string): boolean {
  if (modes.current().defaultTool !== id) return false;
  const holder = holderOf(followingsOf(slot)(modes), id);
  if (!holder) return false;
  holder.setActive(id);
  return true;
}

/** The tool leaving the mode `following` is in goes back to, or undefined to leave the slot as it is. */
function restoreOf(following: Following): string | null | undefined {
  const { entered } = following;
  if (!entered || entered.displaced === undefined) return undefined;
  const held = heldBy(following);
  return [entered.from, entered.displaced].find((id) => id === null || held(id));
}

/** The tool leaving the mode `modes` is in would make active, in the active slot `slot` stands for: undefined when
 *  leaving it leaves the slot as it is, as it does from normal or from a mode whose default tool never took the slot. */
export function modeReturnToolOf(slot: object, modes: ReadonlyModeRegistry): string | null | undefined {
  const following = followingsOf(slot)(modes);
  return following.entered?.mode === modes.current() ? restoreOf(following) : undefined;
}

function enter(
  following: Following, mode: ModeDefinition, from: string | null, now: string | null, displaced: string | null = from,
): void {
  const target = defaultToolOf(mode, heldBy(following));
  following.entered = { mode, from, displaced: target === null ? undefined : displaced };
  following.left = null;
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

/** Leave the mode `following` is in, as its last canvas goes. */
function leave(following: Following, now: () => string | null): void {
  const { entered } = following;
  if (!entered) return;
  const active = now();
  const back = restoreOf(following);
  following.entered = null;
  if (back !== undefined) activate(following, back, active);
  following.left = { entered, active, after: now() };
}

/** Undo {@link leave}, unless the mode has changed since; a tool picked since stays. The tool active until then waits
 *  for a canvas that holds it, the first to re-run being any of those sharing the slot. */
function resume(following: Following, mode: ModeDefinition, now: string | null): void {
  const { left } = following;
  if (!left) return;
  const { entered, active, after } = left;
  const current = (following.entered ?? entered) === entered && entered.mode === mode;
  if (current) following.entered = entered;
  const moves = current && now === after;
  if (moves && active !== null && !heldBy(following)(active)) return;
  following.left = null;
  if (moves) activate(following, active, now);
}

/**
 * Follows `modes` with the active tool: entering a mode that names a
 * `defaultTool` activates it, and leaving that mode restores the tool active
 * at entry, or the one the default tool replaced if that is gone. A mode already active when this mounts counts as entered then, and a default tool that registers after
 * its mode was entered is activated as it registers. Canvases sharing the active slot and `modes` follow as one, with
 * the tools of them all; the last to unmount, or to lose `modes`, leaves the mode it was in.
 */
export function useModeDefaultTool(modes: ReadonlyModeRegistry | undefined, tools: ModeDefaultToolTarget): void {
  const canvas = useLatest(tools);
  const { has, slot } = tools;
  const ranFor = useRef<ReadonlyModeRegistry | undefined>(undefined);
  useEffect(() => {
    // StrictMode, or an `<Activity>` shown again, re-runs this for a canvas that never went: not a mode entered anew.
    const again = ranFor.current === modes;
    ranFor.current = modes;
    if (!modes) return;
    const joined = new Set<Following>();
    const now = (): string | null => canvas.current.current();
    const join = (): Following => {
      const following = followingsOf(slot())(modes);
      following.canvases.add(canvas);
      joined.add(following);
      return following;
    };
    const sync = (initial?: string | null): void => follow(join(), modes.current(), now(), initial);
    if (again) resume(join(), modes.current(), now());
    sync(canvas.current.initial);
    const off = modes.subscribe(() => sync());
    return () => {
      off();
      const here = followingsOf(slot())(modes);
      for (const following of joined) {
        if (following.canvases.size === 1) {
          if (following === here) leave(following, now);
          else following.entered = null;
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
