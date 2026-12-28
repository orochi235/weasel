import type { CapabilityTag } from '@weasel-js/modes';
import { useEffect, useRef } from 'react';
import { matchKey } from '@weasel-js/gestures';
import { createPart } from '@weasel-js/registry';
import { useActionsRegistry } from '../interactions/actions/ActionsProvider';
import type { ActionsRegistry } from '../interactions/actions/registry';
import {
  buildToolOffhandBindings,
  createToolOffhandAction,
  offhandKeyFor,
  type ToolOffhandBindingSpec,
} from '../interactions/actions/toolOffhand';
import type { Contribution, HotkeyTrigger } from './types';

type Hold = ToolOffhandBindingSpec & { key: string };

/** The holds every live caller over one registry declares, and the one action registered for them. */
interface OffhandCallers {
  /** Newest last. */
  readonly specs: Map<object, readonly Hold[]>;
  release: () => void;
}

const callersOf = createPart((_registry: ActionsRegistry): OffhandCallers => ({ specs: new Map(), release: () => {} }));

/** Every caller's holds, the newest caller's first, so its hold wins a key two callers bind. A hold two callers
 *  declare alike is listed once. */
function mergedSpecs(callers: OffhandCallers): ToolOffhandBindingSpec[] {
  const out: Hold[] = [];
  for (const specs of [...callers.specs.values()].reverse()) {
    for (const s of specs) {
      if (!out.some((prior) => prior.toolId === s.toolId
        && (matchKey(prior.key, s.key) || matchKey(s.key, prior.key))
        && (prior.capabilities ?? []).every((tag) => s.capabilities?.includes(tag)))) {
        out.push(s);
      }
    }
  }
  return out;
}

function syncHolds(registry: ActionsRegistry, callers: OffhandCallers): void {
  const before = callers.release;
  const specs = mergedSpecs(callers);
  callers.release = specs.length === 0
    ? () => {}
    : registry.register(createToolOffhandAction(buildToolOffhandBindings(specs)));
  before();
}

/**
 * Binds the consolidated `tool.offhand` action for every entry declaring an
 * `offhand` trigger, in the nearest `<ActionsProvider>`; its invoker reads
 * `params.toolId` off the matched binding. The registry answers one action per
 * id, so the callers sharing a registry share one action carrying the holds of
 * all of them. `useContributions` calls it, and so does any host that
 * assembles its entries above its own provider — `<SceneCanvas>` does — since
 * a null registry here registers nothing.
 */
export function useOffhandAction(entries: readonly Contribution<unknown>[]): void {
  const actionsRegistry = useActionsRegistry();
  const caller = useRef({}).current;
  const offhandSig = JSON.stringify(entries
    .filter((e) => e.eligibility?.offhand)
    .map((e) => [e.id, e.eligibility.offhand, e.eligibility.capabilities ?? []]));
  useEffect(() => {
    if (!actionsRegistry) return;
    const callers = callersOf(actionsRegistry);
    return () => {
      if (callers.specs.delete(caller)) syncHolds(actionsRegistry, callers);
    };
  }, [actionsRegistry, caller]);
  useEffect(() => {
    const pairs = JSON.parse(offhandSig) as [string, HotkeyTrigger, CapabilityTag[]][];
    if (!actionsRegistry) return;
    const callers = callersOf(actionsRegistry);
    callers.specs.set(caller, pairs.map(([toolId, trigger, capabilities]) => ({ toolId, key: offhandKeyFor(trigger), capabilities })));
    syncHolds(actionsRegistry, callers);
  }, [actionsRegistry, caller, offhandSig]);
}
