import type { ToolsApi } from '@weasel-js/core';
import { eligibleForMode, NORMAL, type ModeDefinition } from '@weasel-js/modes';
import { matchesRegistryFilter, type RegistryEnumSources } from './types';

/** The `tools` source for registry-enum prefs: every tool the palette shows in `startMode`, the mode the app opens
 *  in and restores the last tool in, under the palette's label. Empty until the canvas has built its tools. */
export function toolEnumSources(tools: ToolsApi | null, startMode: ModeDefinition = NORMAL): RegistryEnumSources {
  if (!tools) return {};
  return {
    tools: (filter) => Object.values(tools.registry)
      .filter((t) => !t.presentation?.hide && eligibleForMode(startMode, t.eligibility?.capabilities ?? []))
      .filter((t) => matchesRegistryFilter(t, filter))
      .map((t) => ({ value: t.id, label: t.presentation?.label ?? t.id })),
  };
}
