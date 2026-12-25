import type { Issue } from '@weasel-js/theme/engine';

/** A contrast ratio to two places, rounded down where it falls short of `min`, so a failure never reads as reaching it. */
export const ratioText = (ratio: number, min: number): string => (ratio < min ? Math.floor(ratio * 100) / 100 : ratio).toFixed(2);

export function describeIssue(issue: Issue): string {
  switch (issue.kind) {
    case 'missing-axis-value':
      // The engine names no value where the selection has none for the axis: one the theme does not declare.
      return issue.value === ''
        ? `${issue.path} varies by ${issue.axis}, an axis the theme does not declare`
        : `${issue.path} has no value for ${issue.axis}=${issue.value}`;
    case 'untyped-pin':
    case 'untyped':
      return `${issue.token} needs a type`;
    case 'infeasible-ramp':
      return `no arrangement of ${issue.ramp} meets its gates`;
    case 'contrast-unmet':
      return `${issue.token}: no step reaches ${issue.min}:1 against ${issue.against.join(', ')}; using ${issue.picked} at ${ratioText(issue.ratio, issue.min)}:1`;
    case 'check-failed':
      return `${issue.token} reaches ${ratioText(issue.ratio, issue.min)}:1 against ${issue.against}, under ${issue.min}:1`;
    case 'invalid':
      return `${issue.path}: ${issue.message}`;
  }
}

/** The distinct descriptions of the issues entry `name` of `layer` owns: those whose path is the entry or under it,
 *  a ramp's infeasibility, and a semantic's contrast issues. */
export function issuesAt(issues: readonly Issue[], layer: 'ramps' | 'scales' | 'semantics', name: string): string[] {
  const prefix = `${layer}.${name}`;
  const owns = (i: Issue): boolean => {
    if (i.kind === 'infeasible-ramp') return layer === 'ramps' && i.ramp === name;
    if (i.kind === 'contrast-unmet' || i.kind === 'check-failed') return layer === 'semantics' && i.token === name;
    if (i.kind === 'untyped') return i.layer === layer && i.token === name;
    return 'path' in i && (i.path === prefix || i.path.startsWith(`${prefix}.`));
  };
  return [...new Set(issues.filter(owns).map(describeIssue))];
}
