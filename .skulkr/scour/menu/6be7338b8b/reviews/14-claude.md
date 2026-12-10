## Stepping a number row that holds no value starts from `min` (or 0) and steps past it, so the first step skips the row's first value
- where: packages/menu/src/numberValues.ts:29 (createNumberValues → spin)
- scenario: a number row `{ value: undefined, min: 0, step: 1 }`; ArrowUp (or `+` via the controller's `step` effect) → `spinKey('ArrowUp', 0, …)` gives 1, so the row's first value is 1 and 0 is never reached by stepping up. With `{ value: undefined, min: 5 }` the first step gives 6. A native `<input type=number>` treats empty as 0 and clamps, landing on `min` (5) on the first step. The empty row should land on a starting value (`min`, else 0) on its first step, not one step past it.
- evidence: read (spin.ts `finiteSpin` adds `n * step` to `from` before clamping)
- severity: low
- fix: packages/menu/src/numberValues.ts
- size: line
- cause: empty value substituted as `from` rather than as the landing value
- confidence: likely

## Files read
packages/menu/src/access.ts
packages/menu/src/controller.ts
packages/menu/src/dismiss.ts
packages/menu/src/entries.ts
packages/menu/src/heldValues.ts
packages/menu/src/index.ts
packages/menu/src/keyPlan.ts
packages/menu/src/keys.ts
packages/menu/src/links.ts
packages/menu/src/numberText.ts
packages/menu/src/numberValues.ts
packages/menu/src/pbt.fixture.ts
packages/menu/src/placement.ts
packages/menu/src/triangle.ts
packages/menu/src/typeahead.ts

<!-- done: 1 findings, files read: 15 -->
