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
// @ts-expect-error a mode list and an exclusion in one object: write them as two selectors in an `all`
const modeBoth: Rule = { mode: { in: ['normal', 'draw'], not: 'draw' } };
// @ts-expect-error a capability list and an exclusion in one object
const capBoth: Rule = { capability: { in: ['scene.edit'], not: 'anchors.edit' } };
const cap = { in: ['scene.edit'] as const, not: 'scene.edit' as const };
// @ts-expect-error assembled elsewhere, still both keys
const capAssembled: Rule = { capability: cap };
const modeAll: Rule = { all: [{ mode: { in: ['normal', 'draw'] } }, { mode: { not: 'draw' } }] };
void both; void leaf; void beside; void two; void when; void nested; void modeBoth; void capBoth; void capAssembled;
void modeAll;
