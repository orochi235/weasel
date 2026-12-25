## A null row ID cannot anchor a range
- where: packages/select/src/select.ts:69 (select)
- scenario: A list uses nullable keys for rows, with null identifying its unassigned row. Click null in the order [null, 'a', 'b'], then Shift-click 'b' using the README's range policy. The first click selects null, but the second treats its anchor as absent and selects only 'b'. The range helper over the same order and endpoints returns all three rows.
- evidence: read
- severity: low
- fix: packages/select/README.md
- size: design
- cause: null doubles as an ID and the absent-anchor sentinel
- confidence: sure

## Tree selection misses a directly selected undefined ID
- where: packages/select/src/tree.ts:9 (holderOf)
- scenario: A tree consumer uses an optional field as the key for its unassigned root. With selected = new Set<string | undefined>([undefined]), holderOf(selected, undefined, parentOf) returns null before testing membership. The selection store and range helper accept that same ID, and holderOf promises to return the ID itself when directly selected.
- evidence: read
- severity: low
- fix: packages/select/src/index.ts
- size: design
- cause: nullish root sentinels overlap the unrestricted ID type
- confidence: sure

## Outermost silently removes every selected member of a parent cycle
- where: packages/select/src/tree.ts:24 (outermost)
- scenario: Use the a → b → a parent map from tree.test.ts with ids ['a', 'b']. Each parent walk stops immediately on the other selected ID, so outermost returns an empty array and loses coverage of both selected nodes. The same malformed parent map is rejected when no selected ancestor short-circuits the walk.
- evidence: read
- severity: low
- fix: packages/select/src/tree.test.ts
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

<!-- done: 3 findings, files read: 6 -->
