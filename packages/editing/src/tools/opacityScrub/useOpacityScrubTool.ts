import { useEffect, useMemo, useRef, useState } from 'react';
import { useLatest } from '@weasel-js/react';
import { defineTool } from '@weasel-js/core';
import type { Scene, Tool } from '@weasel-js/core';
import { ActionDisabledReason, createWheelSteps, defineAction, type HotkeyTrigger } from '@weasel-js/routing';
import { createScrubPaints, type ScrubSession } from './scrubPaints';

/** One wheel notch's step, and a Shift notch's. */
export const OPACITY_SCRUB_STEPS = { coarse: 0.05, fine: 0.01 } as const;

/** The wheel's action while the scrub is held. */
export const OPACITY_SCRUB_NUDGE = 'opacityScrub.nudge';

const LABEL = 'Adjust opacity';

declare module '@weasel-js/routing' {
  interface ActionParamSchema {
    /** How far one notch of the wheel moves the opacity, and the wheel's turn, which the dispatcher hands it; a
     *  trackpad's stream of small turns steps once per `WHEEL_STEP_PX` of travel. */
    'opacityScrub.nudge': { step?: number; deltaX?: number; deltaY?: number; deltaMode?: number };
  }
}

/** Options for `useOpacityScrubTool`. */
export interface UseOpacityScrubToolOptions {
  scene: Scene<unknown, string, unknown>;
  /** The nodes a hold scrubs, read as it engages. */
  selection: { current: ReadonlyArray<string> };
  /** What engages the tool while held. Default `'o'`. */
  hotkey?: HotkeyTrigger;
}

/** The tool, and the opacity a hold is scrubbing to as a whole percent, or null while none is. */
export interface OpacityScrub {
  tool: Tool;
  percent: number | null;
}

/**
 * Hold O and turn the wheel to scrub the fill and stroke opacity of the selection and everything inside it, a group's
 * contents included; Shift steps finer. A spring-loaded tool: holding its hotkey engages it, which opens a session
 * over those paints, and every node scales by one ratio, so the brightest lands on the readout and the rest keep their proportions. A run of wheel turns
 * is one undo entry; an edit made in between ends the run, and stays. With nothing paintable selected no session
 * opens and the wheel falls through to the viewport. Locked and hidden nodes are left alone, one locked or hidden
 * mid-hold included, and a node added mid-hold is not taken in. A hold ends, its readout cleared, when the host
 * replaces its scene or nothing it holds paints any more. A node whose fill or stroke is `'inherit'` is scrubbed at
 * the paint it draws with: the scaled paint is set on it, not on the container it inherits from, which unselected
 * siblings may share; undo puts the `'inherit'` back.
 */

/** Numbers every hold's coalescing key, across hook instances: a canvas remounted over the same scene and history
 *  must not reuse a key an earlier mount's hold wrote, or the history would fold two holds into one entry. */
let holds = 0;

export function useOpacityScrubTool({ scene, selection, hotkey = 'o' }: UseOpacityScrubToolOptions): OpacityScrub {
  const sessionRef = useRef<ScrubSession | null>(null);
  const [percent, setPercent] = useState<number | null>(null);

  const sceneRef = useLatest(scene);
  const selectionRef = useLatest(selection);

  const scrub = useMemo(() => {
    const paints = createScrubPaints(() => sceneRef.current, LABEL);
    // The entries `applyLive` wrote are already in history.
    const end = () => {
      sessionRef.current = null;
      setPercent(null);
    };
    /** Brings the open session up to the scene, ending it where it no longer holds; false when it is gone. */
    const live = (): ScrubSession | null => {
      const session = sessionRef.current;
      if (!session) return null;
      const found = paints.revalidate(session);
      if (found === 'ended') { end(); return null; }
      if (found === 'changed') setPercent(Math.round(session.targetAlpha * 100));
      return session;
    };
    return { paints, end, live };
  }, [sceneRef]);

  // A scene swapped in, or an edit that hides, locks, removes or repaints what the hold holds, is met as it happens,
  // not at the next wheel turn.
  useEffect(() => {
    scrub.live();
    return scene.subscribe(() => { scrub.live(); });
  }, [scene, scrub]);

  const tool = useMemo(() => {
    const wheelSteps = createWheelSteps<ScrubSession>();
    const { paints, end, live } = scrub;

    function startSession() {
      const opened = paints.open(selectionRef.current.current);
      if (!opened) return;
      sessionRef.current = { ...opened, scene: sceneRef.current, coalesceKey: `opacityScrub:${++holds}` };
      setPercent(Math.round(opened.base * 100));
    }

    const nudge = defineAction({
      id: OPACITY_SCRUB_NUDGE,
      label: 'Adjust opacity (wheel)',
      enabled: () => (sessionRef.current ? true : ActionDisabledReason.SelectionRequired),
      invoker: {
        timing: 'immediate',
        run: (_deps, params) => {
          const session = live();
          if (!session) return;
          const step = params?.step ?? OPACITY_SCRUB_STEPS.coarse;
          // Held Shift turns a mouse wheel's scroll horizontal in some browsers, macOS's among them.
          const delta = params?.deltaY || (params?.deltaX ?? 0);
          const steps = wheelSteps(session, delta, undefined, params?.deltaMode);
          if (steps === 0) return;
          const target = Math.max(0, Math.min(1, session.targetAlpha - steps * step));
          // A turn past 0 or 1 changes nothing, and records nothing.
          if (target === session.targetAlpha) return;
          session.targetAlpha = target;
          setPercent(Math.round(target * 100));
          paints.applyLive(session);
        },
      },
    });

    return defineTool({
      id: 'opacityScrub',
      hookName: 'useOpacityScrubTool',
      hotkey,
      presentation: { label: 'Opacity scrub', hide: true },
      actions: [nudge],
      bindings: [
        {
          spec: { kind: 'wheel' }, actionId: OPACITY_SCRUB_NUDGE,
          opts: { id: 'opacityScrub.wheel.coarse', params: { step: OPACITY_SCRUB_STEPS.coarse } },
        },
        {
          spec: { kind: 'wheel', mods: { shift: true } },
          actionId: OPACITY_SCRUB_NUDGE,
          opts: { id: 'opacityScrub.wheel.fine', params: { step: OPACITY_SCRUB_STEPS.fine } },
        },
      ],
      onActivate: startSession,
      onDeactivate: end,
    });
  }, [scrub, sceneRef, selectionRef, hotkey]);

  return { tool, percent };
}
