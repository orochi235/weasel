import type { ReadonlyModeRegistry } from './registry';
import type { CapabilityTag } from './capabilities';
import { eligibleForMode } from './modeDefinition';

/** The part of a tool this package needs in order to judge eligibility: its
 *  id and the capabilities it claims. Structural, so a real `ToolDef`
 *  satisfies it without this package depending on the kit. */
export interface ToolLike {
  id: string;
  capabilities?: readonly CapabilityTag[];
}

/** True iff `tool` is usable in the registry's currently active mode. Takes a
 *  `ToolDef`, whose tags are `capabilities`; an assembled `Tool` keeps them under
 *  `eligibility.capabilities` and answers true here in every mode, so gate one
 *  with {@link isContributionEligible}. */
export function isToolEligible(reg: ReadonlyModeRegistry, tool: ToolLike): boolean {
  return eligibleForMode(reg.current(), tool.capabilities ?? []);
}

/** The part of a contribution this package needs in order to judge eligibility: its id and
 *  the capabilities its eligibility claims. Structural, as {@link ToolLike} is. */
export interface ContributionLike {
  id: string;
  eligibility?: { capabilities?: readonly CapabilityTag[] };
}

/** True iff a contribution is usable in the registry's active mode. */
export function isContributionEligible(reg: ReadonlyModeRegistry, entry: ContributionLike): boolean {
  return eligibleForMode(reg.current(), entry.eligibility?.capabilities ?? []);
}
