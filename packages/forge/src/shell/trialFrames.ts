import { createEmitter } from '@weasel-js/registry';
import { createContext, useCallback, useContext, useSyncExternalStore } from 'react';
import type { A11yOutcome, CssVarReport, ToFrame } from '../protocol/messages';

export type { A11yOutcome };

/** The half of a trial's frame that answers a request: each call is one round trip over the frame's channel. */
export interface TrialFrameCalls {
  send: (msg: ToFrame) => void;
  audit: () => Promise<A11yOutcome>;
}

type HighlightTargets = Extract<ToFrame, { type: 'a11y.highlight' }>['targets'];
type ClaimHighlight = (targets: HighlightTargets) => () => void;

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
  /** Null drops the last outcome, as when the render fault it reported has cleared. */
  reportA11y(trialId: string, outcome: A11yOutcome | null): void;
  get(trialId: string): TrialFrame;
  subscribe(listener: () => void): () => void;
}

/** `vars` until the connected frame first reports, so a report of none can be told from no report. */
const UNREPORTED: readonly CssVarReport[] = [];

/** Whether `frame` has sent a `vars` report since it connected, though the report may list none. */
export const varsReported = (frame: TrialFrame): boolean => frame.vars !== UNREPORTED;

const NO_FRAME: TrialFrame = { send: null, vars: UNREPORTED, audit: null, a11y: null };

function createHighlightClaims(send: TrialFrameCalls['send']) {
  const claims: { targets: HighlightTargets }[] = [];
  const highlight = (targets: HighlightTargets) => send({ type: 'a11y.highlight', targets });
  let retired = false;
  const claim: ClaimHighlight = (targets) => {
    if (retired) return () => {};
    const entry = { targets };
    claims.push(entry);
    highlight(targets);
    return () => {
      const index = claims.indexOf(entry);
      if (index < 0) return;
      claims.splice(index, 1);
      if (index === claims.length) highlight(claims.at(-1)?.targets ?? []);
    };
  };
  const retire = () => {
    retired = true;
    if (claims.length === 0) return;
    claims.length = 0;
    highlight([]);
  };
  return { claim, retire };
}

const frameClaims = new WeakMap<TrialFrame, ClaimHighlight>();
const externalClaims = new WeakMap<TrialFrameCalls['send'], ClaimHighlight>();

/** Highlights targets until released, then restores the latest remaining claim. */
export function highlightClaimFor(frame: TrialFrame): ClaimHighlight | null {
  const own = frameClaims.get(frame);
  if (own) return own;
  const { send } = frame;
  if (!send) return null;
  // Custom frame providers expose only the sender, which serves as their connection identity.
  const existing = externalClaims.get(send);
  if (existing) return existing;
  const { claim } = createHighlightClaims(send);
  externalClaims.set(send, claim);
  return claim;
}

export function createTrialFrames(): TrialFrames {
  const frames = new Map<string, TrialFrame>();
  const connections = new Map<string, ReturnType<typeof createHighlightClaims>>();
  const changes = createEmitter();
  const changed = changes.emit;
  const patch = (trialId: string, next: Partial<TrialFrame>) => {
    const frame = frames.get(trialId);
    if (!frame) return;
    const updated = { ...frame, ...next };
    const claim = frameClaims.get(frame);
    if (claim) frameClaims.set(updated, claim);
    frames.set(trialId, updated);
    changed();
  };
  return {
    connect(trialId, calls) {
      connections.get(trialId)?.retire();
      const connection = createHighlightClaims(calls.send);
      const frame: TrialFrame = { send: calls.send, vars: UNREPORTED, audit: calls.audit, a11y: null };
      frameClaims.set(frame, connection.claim);
      connections.set(trialId, connection);
      frames.set(trialId, frame);
      changed();
      return () => {
        if (connections.get(trialId) !== connection) return;
        connection.retire();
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
