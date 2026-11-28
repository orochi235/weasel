## holderOf and outermost never return when parentOf has a cycle
- where: packages/select/src/tree.ts:7 (holderOf)
- scenario: parentOf answers a → b → a (a bad reparent in a consumer tree, or an id that is its own parent) and neither id is in `selected` → the `for` loop walks forever and the page hangs. `outermost` calls it once per id, so the same tree hangs it too. It should stop on an id it has already visited and return `null`.
- evidence: read
- severity: low
- fix: packages/select/src/tree.ts
- size: function
- cause: no visited guard on the ancestor walk
- confidence: sure

## Files read
packages/select/src/index.ts
packages/select/src/pbt.fixture.ts
packages/select/src/same.ts
packages/select/src/select.ts
packages/select/src/store.ts
packages/select/src/tree.ts

<!-- done: 1 findings, files read: 6 -->
