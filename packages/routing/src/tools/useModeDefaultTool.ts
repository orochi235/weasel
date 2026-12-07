import { useEffect, useRef } from 'react';
import { defaultToolOf, type ModeDefinition, type ModeRegistry } from '@weasel-js/modes';
import { useLatest } from '@weasel-js/react';

/** What {@link useModeDefaultTool} reads and writes of the tools. */
export interface ModeDefaultToolTarget {
  /** The tool holding the active slot now, read live: a mode entered and left in one event moves the slot twice
   *  before React renders either. */
  current(): string | null;
  /** The tool the canvas starts on, which `current` may not show yet on the render that mounts it. */
  initial: string | null;
  setActive(id: string | null): void;
  /** Whether `setActive` takes `id`. */
  has(id: string): boolean;
}

/** The mode last entered, the tool active as it was, and the tool to restore on leaving it: undefined when
 *  entering it activated none. */
interface Entered {
  mode: ModeDefinition;
  from: string | null;
  restore: string | null | undefined;
}

/** The tool leaving `prior`'s mode goes back to, or undefined to leave the slot as it is. */
function restoreOf(prior: Entered | null, tools: ModeDefaultToolTarget): string | null | undefined {
  const restore = prior?.restore;
  return restore !== undefined && (restore === null || tools.has(restore)) ? restore : undefined;
}

/**
 * Follows `modes` with the active tool: entering a mode that names a
 * `defaultTool` activates it, and leaving that mode restores the tool active
 * at entry. A mode already active when this mounts counts as entered then, a default tool that registers after
 * its mode was entered is activated as it registers, and `modes` going away leaves the mode it was in.
 */
export function useModeDefaultTool(modes: ModeRegistry | undefined, tools: ModeDefaultToolTarget): void {
  const toolsRef = useLatest(tools);
  // Outlives the effect, so a re-run (StrictMode's, or a new `tools`) does not enter the same mode again.
  const entered = useRef<Entered | null>(null);
  const has = tools.has;
  useEffect(() => {
    if (!modes) {
      const back = restoreOf(entered.current, toolsRef.current);
      entered.current = null;
      if (back !== undefined && back !== toolsRef.current.current()) toolsRef.current.setActive(back);
      return;
    }
    const enter = (next: ModeDefinition, from: string | null): void => {
      const target = defaultToolOf(next, toolsRef.current.has);
      entered.current = { mode: next, from, restore: target === null ? undefined : from };
      const want = target ?? from;
      if (want !== toolsRef.current.current()) toolsRef.current.setActive(want);
    };
    const follow = (): void => {
      const next = modes.current();
      const prior = entered.current;
      if (prior?.mode === next) {
        // Entered before its default tool registered: activate it now that it has.
        if (prior.restore === undefined && defaultToolOf(next, toolsRef.current.has) !== null) enter(next, prior.from);
        return;
      }
      const back = restoreOf(prior, toolsRef.current);
      enter(next, back !== undefined ? back : toolsRef.current.current());
    };
    if (entered.current === null) enter(modes.current(), toolsRef.current.current() ?? toolsRef.current.initial);
    follow();
    return modes.subscribe(follow);
  }, [modes, toolsRef, has]);
}
