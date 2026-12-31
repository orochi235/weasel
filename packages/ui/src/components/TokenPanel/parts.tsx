import { ResetControl } from '../Properties/rowParts/ResetControl';
import s from './TokenPanel.module.css';
import type { TokenEntry } from './tokenTypes';

/** Each name's segments past those every name in the set shares; a name that is all shared keeps its last. Where
 *  that would give two names one label, fewer segments count as shared. */
export function stepLabels(names: readonly string[]): string[] {
  const split = names.map((name) => name.replace(/^--/, '').split('-'));
  let shared = 0;
  while (split.every((segments) => segments.length > shared && segments[shared] === split[0]?.[shared])) shared++;
  const labelsAt = (n: number) => split.map((segments) => segments.slice(n).join('-') || (segments.at(-1) ?? ''));
  let labels = labelsAt(shared);
  while (shared > 0 && new Set(labels).size < labels.length) labels = labelsAt(--shared);
  return labels;
}

/** A family step's name: its group and its label where the segments the label leaves off end with the group, and
 *  otherwise the whole short name, since the group is no part of it. */
export function familyStepName(group: string, short: string, label: string): string {
  const left = short.slice(0, short.length - label.length);
  return left === `${group}-` || left.endsWith(`-${group}-`) ? `${group} ${label}` : short;
}

/** `name` as the panel draws it: without its `--`, and without `prefix`, which may be written with or without one. */
export function shortName(name: string, prefix: string): string {
  const bare = name.replace(/^--/, '');
  const lead = prefix.replace(/^--/, '');
  return lead && bare.startsWith(lead) && bare.length > lead.length ? bare.slice(lead.length) : bare;
}

export function tipOf(token: TokenEntry): string {
  return token.description ? `${token.name} — ${token.description}` : token.name;
}

export function Reset({ name, onPress }: { name: string; onPress: () => void }) {
  return <ResetControl className={s.reset} name={name} onReset={onPress} />;
}
