import type { PrefAction } from './action';

const base = { kind: 'action', name: 'Reset', description: '', default: undefined } as const;
const run = (): void => {};
const named: PrefAction = { ...base, action: 'edit.reset' };
const coded: PrefAction = { ...base, run };
const both: PrefAction = { ...base, action: 'edit.reset', run };
// @ts-expect-error an action leaf names an action or carries a `run`
const neither: PrefAction = base;
void named; void coded; void both; void neither;
