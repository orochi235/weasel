import type { PrefCondition } from './condition';

const test: PrefCondition = { path: 'ready', is: true };
const all: PrefCondition = { all: [test, { not: { any: [] } }] };
// @ts-expect-error a test is not also an `all`
const testAndAll: PrefCondition = { path: 'ready', all: [] };
// @ts-expect-error an `any` is not also a `not`
const anyAndNot: PrefCondition = { any: [], not: test };
void test; void all; void testAndAll; void anyAndNot;
