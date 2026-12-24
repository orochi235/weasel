import type { Rule, Selector } from './rule';

const both: Rule = { all: [{ focused: true, mode: 'normal' }, { any: [{ hovering: true }] }] };
declare const selector: Selector;
const leaf: Rule = selector;
// @ts-expect-error a selector field beside an operator would be dropped
const beside: Rule = { focused: true, all: [{ mode: 'normal' }] };
// @ts-expect-error two operators in one node
const two: Rule = { all: [], not: { focused: true } };
// @ts-expect-error a predicate beside a selector field
const when: Rule = { mode: 'normal', when: () => true };
// @ts-expect-error a mixed node inside a tree
const nested: Rule = { not: { mode: 'normal', any: [] } };
void both; void leaf; void beside; void two; void when; void nested;
