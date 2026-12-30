import { pref } from './build';
import type { PrefAlias } from './alias';
import type { PrefSeparator } from './label';
import type { PrefAction } from './action';

const base = { kind: 'action', name: 'Reset', description: '', default: undefined } as const;
const run = (): void => {};
const named: PrefAction = { ...base, action: 'edit.reset' };
const coded: PrefAction = { ...base, run };
const both: PrefAction = { ...base, action: 'edit.reset', run };
// @ts-expect-error an action leaf names an action or carries a `run`
const neither: PrefAction = base;
void named; void coded; void both; void neither;

const storage = { auto: { on: true }, scopes: [], absentIsDefault: true } as const;
// @ts-expect-error an action owns no stored value
pref.action('edit.reset', storage);
// @ts-expect-error an action group owns no stored value
pref.actions('edit', storage);
// @ts-expect-error an alias owns no stored value
const alias: PrefAlias = { ...base, kind: 'alias', of: 'view.grid', scopes: [] };
// @ts-expect-error a label owns no stored value
pref.label('Help', { absentIsDefault: true });
// @ts-expect-error a separator owns no stored value
const separator: PrefSeparator = { ...base, kind: 'separator', auto: {} };
void alias; void separator;

const registeredOptions = { name: 'Reset', run };
// @ts-expect-error a registered action builder has no callback
pref.action('edit.reset', registeredOptions);
