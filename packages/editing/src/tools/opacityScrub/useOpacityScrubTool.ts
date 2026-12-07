import { useMemo, useRef, useState } from 'react';
import { useLatest } from '@weasel-js/react';
import { asNodeId, defaultCommitAdapter, defineTool } from '@weasel-js/core';
import type { Fill, Op, Scene, Stroke, Tool } from '@weasel-js/core';
import * as coreOps from '@weasel-js/core/ops';
import { ActionDisabledReason, createWheelSteps, defineAction, type HotkeyTrigger } from '@weasel-js/routing';
import { brightestAlphaOf, paintsOf, scrubbedPaints, type PaintSnapshot } from './scrubbedPaints';

interface ScrubSession {
  /** The scene the session opened on: its ids mean nothing in a scene the host swaps in mid-hold. */
  scene: Scene<unknown, string, unknown>;
  /** What this session's ticks coalesce under: one entry per run nothing interrupts. */
  coalesceKey: string;
  snapshots: Map<string, PaintSnapshot>;
  /** The brightest alpha across `snapshots`: every node scales by `targetAlpha / base`. */
  base: number;
  /** The paints each node was last left holding by this session, to tell another edit's from its own. */
  written: Map<string, PaintSnapshot>;
  targetAlpha: number;
}

/** One wheel notch's step, and a Shift notch's. */
export const OPACITY_SCRUB_STEPS = { coarse: 0.05, fine: 0.01 } as const;

/** The wheel's action while the scrub is held. */
export const OPACITY_SCRUB_NUDGE = 'opacityScrub.nudge';

const LABEL = 'Adjust opacity';

declare module '@weasel-js/routing' {
  interface ActionParamSchema {
    /** How far one notch of the wheel moves the opacity, and the wheel's turn, which the dispatcher hands it; a
     *  trackpad's stream of small turns steps once per `WHEEL_STEP_PX` of travel. */
    'opacityScrub.nudge': { step?: number; deltaX?: number; deltaY?: number };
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
 * opens and the wheel falls through to the viewport. Locked and hidden nodes are left alone, and a hold whose scene the
 * host replaces ends there.
 */
export function useOpacityScrubTool({ scene, selection, hotkey = 'o' }: UseOpacityScrubToolOptions): OpacityScrub {
  const sessionRef = useRef<ScrubSession | null>(null);
  const sessionCount = useRef(0);
  const [percent, setPercent] = useState<number | null>(null);

  const sceneRef = useLatest(scene);
  const selectionRef = useLatest(selection);

  const tool = useMemo(() => {
    const wheelSteps = createWheelSteps<ScrubSession>();

    function readSnapshot(id: string): PaintSnapshot | null {
      const s = sceneRef.current;
      const nid = asNodeId(id);
      const node = s.get(nid);
      if (!node || s.isLocked(nid) || s.isHidden(nid)) return null;
      const data = (node.data ?? {}) as { fill?: Fill | null; stroke?: Stroke | null };
      const snapshot = { fill: data.fill, stroke: data.stroke };
      const paints = paintsOf(snapshot);
      return paints.fill || paints.stroke ? snapshot : null;
    }

    function applyLive(session: ScrubSession) {
      const s = sceneRef.current;
      const ops: Op[] = [];
      for (const [id, snap] of session.snapshots) {
        const node = s.get(asNodeId(id));
        if (!node) continue;
        const out = scrubbedPaints(snap, session.targetAlpha, session.base);
        session.written.set(id, out);
        const from = node.data as object;
        const to = {
          ...from,
          ...(out.fill !== undefined ? { fill: out.fill } : {}),
          ...(out.stroke !== undefined ? { stroke: out.stroke } : {}),
        };
        ops.push(coreOps.setData({ id, from, to, label: LABEL }));
      }
      if (ops.length === 0) return;
      s.batch(LABEL, () => { s.applyBatch(ops, LABEL, defaultCommitAdapter(s)); }, { coalesceKey: session.coalesceKey });
    }

    /** `ids` and everything inside them, each once: a group paints nothing itself, its contents do. */
    function withDescendants(ids: Iterable<string>): Set<string> {
      const out = new Set<string>();
      const visit = (id: string) => {
        if (out.has(id)) return;
        out.add(id);
        for (const child of sceneRef.current.childrenOf(asNodeId(id))) visit(child);
      };
      for (const id of ids) visit(id);
      return out;
    }

    function snapshotsOf(ids: Iterable<string>) {
      const snapshots = new Map<string, PaintSnapshot>();
      let base = 0;
      for (const id of withDescendants(ids)) {
        const snap = readSnapshot(id);
        if (!snap) continue;
        snapshots.set(id, snap);
        base = Math.max(base, brightestAlphaOf(snap));
      }
      return { snapshots, base, written: new Map(snapshots) };
    }

    /** A paint edit made since the session last wrote becomes the session's new starting point. */
    function rebaseIfRepainted(session: ScrubSession) {
      const repainted = [...session.written].some(([id, w]) => {
        const data = sceneRef.current.get(asNodeId(id))?.data as PaintSnapshot | undefined;
        return !data || data.fill !== w.fill || data.stroke !== w.stroke;
      });
      if (!repainted) return;
      Object.assign(session, snapshotsOf(session.snapshots.keys()));
      session.targetAlpha = session.base;
    }

    function startSession() {
      const { snapshots, base, written } = snapshotsOf(selectionRef.current.current);
      if (snapshots.size === 0) return;
      sessionRef.current = {
        scene: sceneRef.current,
        coalesceKey: `opacityScrub:${++sessionCount.current}`,
        snapshots,
        base,
        written,
        targetAlpha: base,
      };
      setPercent(Math.round(base * 100));
    }

    // The entries `applyLive` wrote are already in history.
    function commitSession() {
      sessionRef.current = null;
      setPercent(null);
    }

    const nudge = defineAction({
      id: OPACITY_SCRUB_NUDGE,
      label: 'Adjust opacity (wheel)',
      enabled: () => (sessionRef.current ? true : ActionDisabledReason.SelectionRequired),
      invoker: {
        timing: 'immediate',
        run: (_deps, params) => {
          const session = sessionRef.current;
          if (!session) return;
          if (session.scene !== sceneRef.current) { commitSession(); return; }
          rebaseIfRepainted(session);
          const step = params?.step ?? OPACITY_SCRUB_STEPS.coarse;
          // Held Shift turns a mouse wheel's scroll horizontal in some browsers, macOS's among them.
          const delta = params?.deltaY || (params?.deltaX ?? 0);
          const steps = wheelSteps(session, delta);
          if (steps === 0) return;
          session.targetAlpha = Math.max(0, Math.min(1, session.targetAlpha - steps * step));
          setPercent(Math.round(session.targetAlpha * 100));
          applyLive(session);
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
      onDeactivate: commitSession,
    });
  }, [sceneRef, selectionRef, hotkey]);

  return { tool, percent };
}
