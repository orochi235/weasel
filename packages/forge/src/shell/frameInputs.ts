import { stableStringify, type ToFrame } from '../protocol/messages';
import { changedOverrides } from './cssVars/changedOverrides';
import type { CssOverrides } from './cssVars/overrides';
import type { Link } from './frameLink';
import { storyConfig } from './globals';

/** Sends the frame, in one message, whichever of the trial's config, state and globals in `next` differ from what it
 *  holds; true when any did. */
export function sendInputs(current: Link, sent: NonNullable<Link['sent']>, next: NonNullable<Link['sent']>): boolean {
  const changed: Extract<ToFrame, { type: 'inputs' }> = { type: 'inputs' };
  const { state, globals } = next;
  const config = storyConfig(next.config, sent.config);
  if (config !== sent.config) {
    sent.config = config;
    changed.config = config;
  }
  if (state !== sent.state) {
    sent.state = state;
    changed.state = state;
  }
  if (globals !== sent.globals && stableStringify(globals) !== stableStringify(sent.globals)) {
    sent.globals = globals;
    changed.globals = globals;
  }
  if (Object.keys(changed).length === 1) return false;
  current.channel.send(changed);
  current.inputs += 1;
  return true;
}

/** Sends the frame each override in `next` that differs from what it holds. A frame not `ready` yet takes them all then. */
export function sendOverrides(current: Link, next: CssOverrides): void {
  if (current.overrides === null) return;
  for (const [name, value] of changedOverrides(current.overrides, next)) current.channel.send({ type: 'vars.set', name, value });
  current.overrides = next;
}

/** Tells the frame that the config it was last sent includes its first `taken` writes. */
export function sendWrites({ writes, channel }: Link, taken: number): void {
  if (taken <= writes.told) return;
  writes.told = taken;
  channel.send({ type: 'writes', taken });
}
