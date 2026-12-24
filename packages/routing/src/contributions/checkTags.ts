import { checkCapabilities } from '@weasel-js/modes';
import type { Contribution } from './types';

/** `entries` itself, a list or a map by id. Throws on one whose `eligibility.capabilities` holds a malformed
 *  tag, which every mode would refuse. */
export function withCheckedTags<T extends { values(): Iterable<Contribution<unknown>> }>(entries: T): T {
  for (const { id, eligibility } of entries.values()) {
    if (eligibility?.capabilities) checkCapabilities(eligibility.capabilities, `contribution "${id}"`);
  }
  return entries;
}
