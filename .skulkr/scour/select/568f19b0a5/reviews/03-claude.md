# Findings: select

## A range walked over an `order` with a repeated id selects that id twice
- where: packages/select/src/select.ts:79 (rangeIn)
- scenario: `select({ids:['a'],anchor:'a'}, 'c', 'range', {order:['a','b','a','c']})` → ids `['a','b','a','c']`. The `between` path dedupes with `once`, but the `order` path does not. Both paths should return each id once.
- evidence: read
- severity: low
- fix: packages/select/src/select.ts
- size: line
- cause: once() applied to between path only
- confidence: sure

## A toggle keeps duplicate ids from the incoming selection
- where: packages/select/src/select.ts:65 (select, toggle branch)
- scenario: `state.ids = ['a','a']`, toggle 'b' → `['a','a','b']`. The range and replace paths always produce deduplicated ids, but the toggle path passes duplicates through. (A store built by `createSelectionStore` dedupes them on set.)
- evidence: read
- severity: low
- fix: packages/select/src/select.ts
- size: line
- cause: toggle path skips once()
- confidence: sure

## `holderOf` and `outermost` hang when a `parentOf` contains a cycle
- where: packages/select/src/tree.ts:7 (holderOf)
- scenario: a `parentOf` where `a → b → a` (for example, a reparent that is half-applied) and nothing in the cycle is selected → the for-loop never ends. It should stop or throw.
- evidence: read
- severity: low
- fix: packages/select/src/tree.ts
- size: function
- cause: no visited guard on ancestor walk
- confidence: sure

## Files read
packages/select/src/index.ts
packages/select/src/pbt.fixture.ts
packages/select/src/same.ts
packages/select/src/select.ts
packages/select/src/store.ts
packages/select/src/tree.ts

<!-- done: 3 findings, files read: 6 -->
