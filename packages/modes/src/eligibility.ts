import type { ReadonlyModeRegistry } from './registry';
import type { CapabilityTag } from './capabilities';
import { eligibleForMode } from './modeDefinition';

/** What this package reads off a tool or contribution to judge eligibility: its id and the capabilities it
 *  claims, which a `ToolDef` keeps in `capabilities`, and an assembled `Tool` or a contribution in
 *  `eligibility.capabilities`. Structural, so each satisfies it without this package depending on the kit. */
export interface ToolLike {
  id: string;
  capabilities?: readonly CapabilityTag[];
  eligibility?: { capabilities?: readonly CapabilityTag[] };
}

/** A contribution, read as {@link ToolLike} is. */
export type ContributionLike = ToolLike;

/** Every tag `entry` claims, wherever it keeps them. */
function tagsOf({ capabilities = [], eligibility }: ToolLike): readonly CapabilityTag[] {
  return [...capabilities, ...(eligibility?.capabilities ?? [])];
}

/** True iff `tool`, a `ToolDef` or an assembled `Tool`, is usable in the registry's currently active mode. */
export function isToolEligible(reg: ReadonlyModeRegistry, tool: ToolLike): boolean {
  return eligibleForMode(reg.current(), tagsOf(tool));
}

/** True iff a contribution is usable in the registry's active mode. Takes what {@link isToolEligible} does. */
export function isContributionEligible(reg: ReadonlyModeRegistry, entry: ContributionLike): boolean {
  return eligibleForMode(reg.current(), tagsOf(entry));
}
