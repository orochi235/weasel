import type { PrefAliasTargets } from '@weasel-js/prefs';

/**
 * What is disabled inside an alias's row, asked by its target's paths: what the target's schema disables there, or
 * everything, where the alias is disabled while its target is not, by a condition of its own or of a section above it.
 */
export function aliasDisabledAt(targets: Pick<PrefAliasTargets, 'disabledAt'>, aliasOff: boolean, target: string): (path: string) => boolean {
  return aliasOff && !targets.disabledAt(target) ? () => true : targets.disabledAt;
}
