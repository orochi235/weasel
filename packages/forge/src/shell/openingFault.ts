import { getOwn } from '@weasel-js/registry';
import { isPlainObject } from '@weasel-js/core';

const FAULT_KEY = '$forgeOpeningFault';

/** What a story's initializer threw. */
export interface OpeningFault {
  error: unknown;
  /** What the fault says, which is all a copied or saved trial keeps of `error`. */
  message: string;
}

/** Each fault read off a trial's state, one object per state, holding what was thrown where this page threw it. */
const faults = new WeakMap<object, OpeningFault>();

/**
 * The trial state that says the story's initializer threw `error`: plain data, so a copied or saved trial still says
 * it. It stands where the story's state would, and `storyState` keeps it from anything that reads that.
 */
export function openingFaultState(error: unknown): unknown {
  const message = error instanceof Error ? error.message : String(error);
  const state = { [FAULT_KEY]: message };
  faults.set(state, { error, message });
  return state;
}

/** The fault `state` stands for, the same object each time; undefined where it is a story's own state. */
export function openingFaultOf(state: unknown): OpeningFault | undefined {
  if (!isPlainObject(state)) return undefined;
  const message = getOwn(state as Record<string, unknown>, FAULT_KEY);
  if (typeof message !== 'string') return undefined;
  const fault = faults.get(state) ?? { error: new Error(message), message };
  faults.set(state, fault);
  return fault;
}

/** `state` as the story's own: null, as before its initializer has answered, where it stands for a fault. */
export function storyState(state: unknown): unknown {
  return openingFaultOf(state) ? null : state;
}
