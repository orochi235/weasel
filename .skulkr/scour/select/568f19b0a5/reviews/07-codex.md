## A null row ID cannot serve as a range anchor
- where: packages/select/src/select.ts:69 (select)
- scenario: A list uses a nullable category key as its row ID, with null identifying the uncategorized row. With order [null, 'work', 'home'], pressing null and then range-pressing 'home' selects only 'home'. A range from the pressed row should cover all three rows. The generic API accepts this ID type, and rangeOf itself finds the null endpoint.
- evidence: read
- severity: low
- fix: packages/select/src/select.test.ts, packages/select/README.md
- size: design
- cause: null doubles as a valid ID and the missing anchor
- confidence: sure

## A selected undefined ID cannot hold itself
- where: packages/select/src/tree.ts:9 (holderOf)
- scenario: A category tree keyed by string | undefined uses undefined for its uncategorized root. With that root explicitly selected, holderOf(selected, undefined, parentOf) returns null before checking membership. The documented self-match should return the selected ID. The same sentinel ambiguity prevents a child from expressing that root as its parent.
- evidence: read
- severity: low
- fix: packages/select/src/tree.test.ts
- size: design
- cause: root sentinels overlap the generic ID domain
- confidence: sure

## A parent cycle through selected IDs silently clears them
- where: packages/select/src/tree.ts:24 (outermost)
- scenario: With the cyclic parent map already exercised by tree.test.ts, call outermost(['a', 'b'], cyclicParentOf). Each ID's immediate parent is selected, so both walks return before detecting a revisit and the result is []. Reject the invalid ancestry with a cycle error instead of silently dropping the entire selection.
- evidence: read
- severity: low
- fix: packages/select/src/tree.test.ts
- size: function
- cause: selected ancestor short-circuits cycle detection
- confidence: sure

## A one-run property replay fails the default coverage thresholds
- where: packages/select/src/pbt.fixture.ts:7 (runs)
- scenario: Use WEASEL_PBT_RUNS=1 to isolate a property-test case. The store property in values.pbt.test.ts generates at most 12 writes in one run, but still requires at least 30 reference-preserving writes from the default 300-run budget. The tally therefore fails even when every generated assertion succeeds. The override and the tally thresholds need to use the same run budget.
- evidence: read
- severity: low
- fix: packages/select/src/select.pbt.test.ts, packages/select/src/store.pbt.test.ts, packages/select/src/tree.pbt.test.ts, packages/select/src/values.pbt.test.ts
- size: design
- cause: coverage thresholds use the default run count
- confidence: sure

## Files read

packages/select/src/index.ts
packages/select/src/pbt.fixture.ts
packages/select/src/same.ts
packages/select/src/select.ts
packages/select/src/store.ts
packages/select/src/tree.ts

<!-- done: 4 findings, files read: 6 -->
