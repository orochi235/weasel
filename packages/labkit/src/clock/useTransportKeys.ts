import {
  type Action,
  ActionDisabledReason,
  type ActionsRegistry,
  useLatest,
} from '@weasel-js/core';
import { composedParentOf, focusedElementOf } from '@weasel-js/gestures';
import { createContext, type RefObject, useContext, useEffect, useState } from 'react';
import { createKeyClaims, type KeyClaims, useClaimed } from '../lab/keyClaims';
import { useLabCommandsOptional } from '../lab/LabContext';
import { owningTrial, useOwnsTrial } from '../lab/owningTrial';
import type { TransportControl } from './transportControl';

/** A canvas has bindings of its own on every transport key. A field, and Space on a control it activates, the
 *  dispatcher already leaves to them. */
const OWNS_EVERY_KEY = 'canvas';

/** Widgets that move their own value or selection with the arrows, Home and End. */
const NAVIGATES = [
  'slider',
  'spinbutton',
  'scrollbar',
  'tablist',
  'listbox',
  'grid',
  'treegrid',
  'tree',
  'radiogroup',
  'menu',
  'menubar',
  'toolbar',
]
  .map((role) => `[role="${role}"]`)
  .join(', ');
const NAVIGATION_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'Home', 'End']);

/** Whether the element focus is on answers `key` itself, so the transport leaves it. */
function focusOwnsKey(at: Element | null, key: string): boolean {
  const owners = NAVIGATION_KEYS.has(key) ? `${OWNS_EVERY_KEY}, ${NAVIGATES}` : OWNS_EVERY_KEY;
  // Out of a shadow root to its host, where `closest` stops.
  for (let el = at; el; el = composedParentOf(el)) if (el.matches(owners)) return true;
  return false;
}

/** The element focus is on in the document a key comes from: of the documents `transports` sit in, the one that
 *  has focus, else the first. Followed into open shadow roots, where `activeElement` names the host. */
function focusAmong(transports: Iterable<KeyedTransport>): Element | null {
  const docs = new Set<Document>();
  for (const t of transports) {
    const doc = t.anchor()?.ownerDocument;
    if (doc) docs.add(doc);
  }
  if (docs.size === 0 && typeof document !== 'undefined') docs.add(document);
  const all = [...docs];
  const doc = all.find((d) => d.hasFocus()) ?? all[0];
  return doc ? focusedElementOf(doc.activeElement) : null;
}

/** The share of a pass an arrow key moves the playhead. */
const ARROW_STEP = 0.05;

/** The keys a transport answers, by the action that answers each. */
const KEYS = [
  { id: 'lab.transport.toggle', label: 'Play or pause', key: ' ' },
  { id: 'lab.transport.faster', label: 'Faster', key: '>' },
  { id: 'lab.transport.slower', label: 'Slower', key: '<' },
  { id: 'lab.transport.forward', label: 'Step forward', key: 'ArrowRight' },
  { id: 'lab.transport.back', label: 'Step back', key: 'ArrowLeft' },
  { id: 'lab.transport.start', label: 'Go to start', key: 'Home' },
  { id: 'lab.transport.end', label: 'Go to end', key: 'End' },
  { id: 'lab.transport.reverse', label: 'Reverse', key: 'r' },
] as const;

/** Keys that flip a state, which a held key's autorepeat would flip back and forth. */
const TOGGLES = new Set<string>([' ', 'r']);

/** One keyed transport: where it sits, and the control it works. */
interface KeyedTransport {
  anchor: () => Element | null;
  control: () => TransportControl | null;
}

type TransportKeys = KeyClaims<KeyedTransport>;

export const TransportKeysContext = createContext<TransportKeys | null>(null);
export const TransportKeysProvider = TransportKeysContext.Provider;

/**
 * Registers the transport's key actions on the lab's `registry` and returns what keyed transports claim them
 * through. A key goes to the first transport of the trial it comes from that answers it, else, from outside every
 * trial, of the lab's focused one (`focusedTrialId`, read as the key lands), and then to one outside every trial.
 */
export function useTransportKeyActions(
  registry: ActionsRegistry,
  focusedTrialId: string | null,
): TransportKeys {
  const focused = useLatest(focusedTrialId);
  const owns = useLatest(useOwnsTrial());
  const [keys] = useState(() => createKeyClaims<KeyedTransport>());
  const keyed = useClaimed(keys);
  useEffect(() => {
    if (!keyed) return;
    const act = (key: string): (() => void) | null => {
      const all = [...keys.all.keys()];
      const at = focusAmong(all);
      if (focusOwnsKey(at, key)) return null;
      const owner = owningTrial(at, owns.current) ?? focused.current;
      for (const t of ranked(all, owner, owns.current)) {
        const c = t.control();
        const run = c && keyAction(key, c);
        if (run) return run;
      }
      return null;
    };
    const actions: Action[] = KEYS.map(({ id, label, key }) => ({
      id,
      label,
      defaultBinding: [{ spec: { kind: 'key', key, mods: { shift: 'optional' } } }],
      enabled: () => (act(key) ? true : ActionDisabledReason.NotApplicable),
      invoker: {
        timing: 'immediate',
        run: (_deps, params) => {
          if (TOGGLES.has(key) && params?.repeat === true) return;
          act(key)?.();
        },
      },
    }));
    const offs = actions.map((a) => registry.register(a));
    return () => {
      for (const off of offs) off();
    };
  }, [registry, keys, focused, owns, keyed]);
  return keys;
}

/**
 * Space plays and pauses, the arrows step the playhead, Home and End jump to
 * the pass's ends, R flips the direction and `<` / `>` step the speed — the
 * lab's `lab.transport.*` actions, while `enabled` and while focus is outside a
 * field, a canvas, and a control or widget that answers the key itself. A transport inside a trial answers keys from
 * that trial, and from outside every trial while its trial is the lab's focused one, as the trial's own chords do;
 * one outside every trial answers the keys none of those take. Outside a `<Lab>` it answers none.
 */
export function useTransportKeys(
  anchor: RefObject<HTMLElement | null>,
  control: TransportControl | null,
  enabled: boolean,
): void {
  const keys = useContext(TransportKeysContext);
  const latest = useLatest(control);
  useEffect(() => {
    if (!enabled || !keys) return;
    return keys.claim({ anchor: () => anchor.current, control: () => latest.current });
  }, [anchor, enabled, keys, latest]);
}

/** The transport keys' actions for the lab around the caller, and what claims them. */
export function useLabTransportKeys(registry: ActionsRegistry): TransportKeys {
  return useTransportKeyActions(registry, useLabCommandsOptional()?.focusedTrialId ?? null);
}

/** The transports that may answer a key belonging to trial `owner`: that trial's, then those outside every trial. */
function ranked(
  all: readonly KeyedTransport[],
  owner: string | null,
  owns: (id: string) => boolean,
): KeyedTransport[] {
  const trials = all.map((t) => owningTrial(t.anchor(), owns));
  const of = (trial: string | null) => all.filter((_, i) => trials[i] === trial);
  return owner === null ? of(null) : [...of(owner), ...of(null)];
}

function keyAction(key: string, c: TransportControl): (() => void) | null {
  const step = c.length * ARROW_STEP;
  switch (key) {
    case ' ':
      return () => c.toggle();
    case '>':
      return c.speedStep(1) === undefined ? null : () => c.stepSpeed(1);
    case '<':
      return c.speedStep(-1) === undefined ? null : () => c.stepSpeed(-1);
  }
  if (!c.scrubs) return null;
  switch (key) {
    case 'ArrowRight':
      return () => c.seek(c.playhead + step);
    case 'ArrowLeft':
      return () => c.seek(c.playhead - step);
    case 'Home':
      return () => c.seek(c.start);
    case 'End':
      return () => c.seek(c.start + c.length);
    case 'r':
      return () => c.setBackward(!c.backward);
    default:
      return null;
  }
}
