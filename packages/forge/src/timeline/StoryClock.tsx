import { type ClockHandle, createClock, createClockRegistry } from '@weasel-js/clock';
import { useClockLoop } from '@weasel-js/clock/react';
import { useLatest } from '@weasel-js/react';
import { type ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { StoryRoleContext } from '../csf/argsContext';
import type { LoadedStory } from '../story/types';
import { clockSpecOf } from './clockSpec';
import { ClockContext } from './context';
import type { TimelineSpec } from './types';

const keyOf = (spec: TimelineSpec | null): string | null => {
  if (!spec) return null;
  const { origin, duration, loop, speed } = clockSpecOf(spec);
  return `${origin}|${duration}|${loop}|${speed}`;
};

/**
 * A clock of the story's own, where no lab makes one: made when `spec` appears, dropped when it goes, and redeclared
 * when it changes; the clock keeps any span the story's `setSpan` laid over it.
 */
export function useOwnClock(spec: TimelineSpec | null): ClockHandle | null {
  const [handle, setHandle] = useState(() => (spec ? createClock(clockSpecOf(spec)) : null));
  let current = handle;
  if (spec && !handle) {
    current = createClock(clockSpecOf(spec));
    setHandle(current);
  } else if (!spec && handle) {
    current = null;
    setHandle(null);
  }
  const latest = useLatest(spec);
  const key = keyOf(spec);
  // Keyed by clock too: one made afresh in the render is already built from `key`.
  const declared = useRef({ clock: current, key });
  useEffect(() => {
    if (!current || !latest.current) return;
    const was = declared.current;
    declared.current = { clock: current, key };
    if (was.clock !== current || key === was.key) return;
    current.declare(clockSpecOf(latest.current));
  }, [current, key, latest]);
  return current;
}

/** Stays in the tree whether the clock is the one around it or its own, so a timeline coming or going under a running
 *  story never remounts it. */
function ClockHost({ outer, spec, children }: { outer: ClockHandle | null; spec: TimelineSpec | null; children: ReactNode }) {
  const own = useOwnClock(spec);
  const registry = useMemo(() => createClockRegistry(own), [own]);
  useClockLoop(registry);
  return <ClockContext.Provider value={outer ?? own}>{children}</ClockContext.Provider>;
}

/**
 * Gives a story declaring a timeline a clock of its own where nothing above supplies one — an index page, a frame, a
 * story test. It stands paused at the span's start, with no transport, until the story moves it.
 */
export function WithStoryClock({ story, config, children }: { story: LoadedStory; config: unknown; children: ReactNode }) {
  const outer = useContext(ClockContext);
  const role = useContext(StoryRoleContext);
  if (!story.timeline) return children;
  const spec = outer ? null : story.timeline(config, role === 'copy' ? null : role.trialId);
  return (
    <ClockHost outer={outer} spec={spec}>
      {children}
    </ClockHost>
  );
}
