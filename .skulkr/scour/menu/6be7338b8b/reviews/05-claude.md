## Pressing a different submenu row while one is open keeps the old child panel's rect for the diagonal allowance
- where: packages/menu/src/controller.ts:118 (openAt), with `set` at controller.ts:88
- scenario: stack `[A, 2]` with A's submenu panel recorded at level 1 by `setPanel`. The user presses submenu row B at level 0: `press` → `openAt(0, B)` → `set([B, null])`. That stack is as long as the old one, so `set` deletes no panel ≥ 2 and keeps level 1's rect, which is A's submenu. Until the renderer calls `setPanel(1, …)` for B's panel, `headingIntoChild` builds its triangle toward where A's submenu was, so a hover moving that way gets deferred for `DIAGONAL_GRACE_MS` (or one heading toward B's real panel doesn't). The fix is to drop panels at levels past `level` whenever the index at `level` changes, not only when the stack gets shorter.
- evidence: read
- severity: low
- fix: packages/menu/src/controller.ts
- size: line
- cause: panels pruned by stack length, not by path change
- confidence: likely

## ArrowUp on an empty number row with a `min` skips over `min`
- where: packages/menu/src/numberValues.ts:28 (createNumberValues → spin)
- scenario: a number row with `value: undefined`, `min: 5` and `step: 1`. ArrowUp (or `+` through the controller's `step` effect) calls `spinKey('ArrowUp', 5, …)`, and `finiteSpin` adds one step, so the row becomes 6. The value 5 can't be reached by stepping up from empty. An HTML number input treats empty as 0, steps, then clamps, which lands on 5. Starting from `min - step` (clamped), or writing `min` on the first step from empty, would land on `min`.
- evidence: read (quantity/src/spin.ts finiteSpin adds `n * step` to `from`)
- severity: low
- size: line
- cause: empty value stands in as min, then gets stepped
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

<!-- done: 2 findings, files read: 15 -->
