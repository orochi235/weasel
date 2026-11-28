## A range over `order` keeps duplicate ids, while a range over `between` drops them
- where: packages/select/src/select.ts:55 (rangeOf), packages/select/src/select.ts:77 (rangeIn)
- scenario: `order` = `['a','b','a','c']`, anchor `'a'`, range-press `'c'`. `rangeOf` slices indexes 0..3 and returns `['a','b','a','c']`, so the selection holds `'a'` twice. The same span given through `between` passes through `once` and comes back `['a','b','c']`. The two paths answer the same question in two ways. A selection with a duplicate id then misreads in `settle` (its length differs from the deduped copy) and in a later toggle (`filter` removes both copies). It only happens when a caller's order repeats an id, such as a flattened tree that lists a node under two parents.
- evidence: read
- severity: low
- fix: packages/select/src/select.ts
- size: line
- cause: `once` applied on the `between` path only
- confidence: sure

## Files read
packages/select/src/index.ts
packages/select/src/pbt.fixture.ts
packages/select/src/same.ts
packages/select/src/select.ts
packages/select/src/store.ts
packages/select/src/tree.ts

<!-- done: 1 findings, files read: 6 -->
