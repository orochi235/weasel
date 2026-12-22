import { createEmitter } from '@weasel-js/registry';
import { createContext, useCallback, useContext, useSyncExternalStore } from 'react';
import type { A11yOutcome, CssVarReport, ToFrame } from '../protocol/messages';

export type { A11yOutcome };

/** The half of a trial's frame that answers a request: each call is one round trip over the frame's channel. */
export interface TrialFrameCalls {
  send: (msg: ToFrame) => void;
  audit: () => Promise<A11yOutcome>;
}

/** What trial chrome can reach of the frame its trial shows. */
export interface TrialFrame {
  /** Null while no frame is connected. */
  send: ((msg: ToFrame) => void) | null;
  /** The frame's latest `vars` report. */
  vars: readonly CssVarReport[];
  /** Runs axe over the story and records the answer as `a11y`. Null while no frame is connected. */
  audit: (() => Promise<A11yOutcome>) | null;
  /** What the last audit found; null until one has run against the connected frame. */
  a11y: A11yOutcome | null;
}

/** Each trial's frame, keyed by trial id: `FrameView` connects and reports, trial chrome reads. */
export interface TrialFrames {
  /** Returns a disconnect that does nothing once a newer connection replaced this one. */
  connect(trialId: string, calls: TrialFrameCalls): () => void;
  report(trialId: string, vars: readonly CssVarReport[]): void;
  reportA11y(trialId: string, outcome: A11yOutcome): void;
  get(trialId: string): TrialFrame;
  subscribe(listener: () => void): () => void;
}

/** `vars` until the connected frame first reports, so a report of none can be told from no report. */
const UNREPORTED: readonly CssVarReport[] = [];

/** Whether `frame` has sent a `vars` report since it connected, though the report may list none. */
export const varsReported = (frame: TrialFrame): boolean => frame.vars !== UNREPORTED;

const NO_FRAME: TrialFrame = { send: null, vars: UNREPORTED, audit: null, a11y: null };

const clearAudits = new WeakMap<TrialFrames, (trialId: string) => void>();

export function clearFrameAudit(frames: TrialFrames | null, trialId: string): void {
  if (frames) clearAudits.get(frames)?.(trialId);
}

export function createTrialFrames(): TrialFrames {
  const frames = new Map<string, TrialFrame>();
  const connections = new Map<string, object>();
  const changes = createEmitter();
  const changed = changes.emit;
  const patch = (trialId: string, next: Partial<TrialFrame>) => {
    const frame = frames.get(trialId);
    if (!frame) return;
    frames.set(trialId, { ...frame, ...next });
    changed();
  };
  const registry: TrialFrames = {
    connect(trialId, calls) {
      // Its own token, not its calls, which a newer connection may reuse.
      const connection = {};
      connections.set(trialId, connection);
      frames.set(trialId, { send: calls.send, vars: UNREPORTED, audit: calls.audit, a11y: null });
      changed();
      return () => {
        if (connections.get(trialId) !== connection) return;
        connections.delete(trialId);
        frames.delete(trialId);
        changed();
      };
    },
    report: (trialId, vars) => patch(trialId, { vars }),
    reportA11y: (trialId, a11y) => patch(trialId, { a11y }),
    get: (trialId) => frames.get(trialId) ?? NO_FRAME,
    subscribe: changes.subscribe,
  };
  clearAudits.set(registry, (trialId) => patch(trialId, { a11y: null }));
  return registry;
}

/** The workshop's `TrialFrames`; `null` outside a `Workshop`. */
export const TrialFramesContext = createContext<TrialFrames | null>(null);

/** The frame of the trial `trialId` names, re-read when it connects or reports. */
export function useTrialFrame(trialId: string): TrialFrame {
  const frames = useContext(TrialFramesContext);
  const subscribe = useCallback((listener: () => void) => frames?.subscribe(listener) ?? (() => {}), [frames]);
  const read = () => frames?.get(trialId) ?? NO_FRAME;
  return useSyncExternalStore(subscribe, read, read);
}
