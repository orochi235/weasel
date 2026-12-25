/** An app that is not weasel's: it names its own icon type and adds a `date` kind, with only the kernel installed. */
import {
  pref, registerPrefKind, repairPrefValue,
  type PrefIcon, type PrefLeaf, type PrefValueBase, type PrefValueOf,
} from '@weasel-js/prefs-kernel';

type AppIcon = 'calendar' | 'person';
interface PrefDate extends PrefValueBase<'date', string> { earliest?: string }

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostTypes { icon: AppIcon }
  interface PrefHostKinds { date: PrefDate }
}

type Same<A, B> = (<X>() => X extends A ? 1 : 2) extends <X>() => X extends B ? 1 : 2 ? true : false;
const is = <T extends true>(): T | undefined => undefined;
is<Same<PrefIcon, AppIcon>>();
is<Same<PrefValueOf<PrefDate>, string>>();
// @ts-expect-error not one of the app's icons
pref.boolean('Reminders', true, { icon: 'weasel' });

registerPrefKind('date', {
  check: (stored, leaf) => (typeof stored === 'string' && !Number.isNaN(Date.parse(stored)) && stored >= (leaf.earliest ?? '') ? stored : undefined),
  compares: 'number',
  scalar: (held) => Date.parse(held as string),
});

const start: PrefDate = { kind: 'date', name: 'Start', description: '', default: '2026-01-01', earliest: '2025-01-01', icon: 'calendar' };
const leaf: PrefLeaf = start;

const checks: [string, () => boolean][] = [
  ['clamps a plain kind', () => repairPrefValue(pref.number('Size', 4, { min: 0, max: 10 }), 12) === 10],
  ['keeps a date the kind takes', () => repairPrefValue(leaf, '2026-05-04') === '2026-05-04'],
  ['reads one it refuses as the default', () => repairPrefValue(leaf, '2024-05-04') === '2026-01-01' && repairPrefValue(leaf, 'soon') === '2026-01-01'],
];

for (const [i, [name, holds]] of checks.entries()) {
  if (!holds()) throw new Error(`prefs-kernel consumer: ${name} did not hold`);
  console.log(`[prefs-kernel] ok ${i + 1}/${checks.length} ${name}`);
}
console.log('[prefs-kernel] passed');
