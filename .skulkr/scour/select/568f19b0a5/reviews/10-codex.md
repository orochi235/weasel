## Lowering the property run count can fail a passing property on its tally
- where: packages/select/src/pbt.fixture.ts:9 (runs)
- scenario: Set WEASEL_PBT_RUNS=1 to replay a single generated case. The helper accepts this positive whole number, but the nearest-ancestor property in tree.pbt.test.ts:34–35 checks fixed coverage minima for two mutually exclusive outcomes. One case can never satisfy both, so even a correct implementation fails. The run-count override and coverage checks should agree on whether a run this small is supported.
- evidence: read
- severity: low
- fix: packages/select/src/tree.pbt.test.ts, packages/select/src/select.pbt.test.ts, packages/select/src/store.pbt.test.ts, packages/select/src/values.pbt.test.ts
- size: design
- cause: run override and coverage minima use different counts
- confidence: sure

## Selecting a null ID loses the range anchor
- where: packages/select/src/select.ts:69 (select)
- scenario: A list uses a nullable category key as its row ID, with order [null, 'draft', 'published']. Pressing the uncategorized row selects [null], but shift-pressing 'published' then selects only ['published']. The declared ID type admits this list, and rangeOf can find both endpoints. The selection should preserve the anchor or reject null IDs at the type boundary.
- evidence: read
- severity: low
- size: design
- cause: null represents both an ID and an absent anchor
- confidence: sure

## An explicitly selected nullish ID has no holder
- where: packages/select/src/tree.ts:9 (holderOf)
- scenario: A tree over nullable category keys passes an explicitly selected uncategorized root with ID undefined. holderOf(new Set([undefined]), undefined, () => null) returns null before checking membership. The documented self-holder rule promises the selected ID itself. The type also accepts null as an ID, which collides with the return value for no holder.
- evidence: read
- severity: low
- size: design
- cause: nullish root sentinels overlap the ID type
- confidence: sure

## Outermost selection silently erases all selected nodes on a parent cycle
- where: packages/select/src/tree.ts:22 (outermost)
- scenario: An imported parent map contains a loop a → b → a, and both rows are selected. The walk from each parent immediately finds the other selected row, so outermost returns an empty array. With only a and an unrelated node selected, the walk can also find a itself through b and drop a. The cycle should be rejected, as in the existing malformed-parent-map case in tree.test.ts:45.
- evidence: read
- severity: low
- size: function
- cause: selected ancestor short-circuits cycle detection
- confidence: sure

## Files read

packages/select/src/index.ts
packages/select/src/pbt.fixture.ts
packages/select/src/same.ts
packages/select/src/select.ts
packages/select/src/store.ts
packages/select/src/tree.ts

<!-- done: 4 findings, files read: 6 -->
