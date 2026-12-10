# Findings: area `menu`

## `spin` reports a key handled when it wrote nothing (disabled row, closed menu)
- where: packages/menu/src/numberValues.ts:28 (createNumberValues → spin)
- scenario: a renderer calls `controller.spin(e, 'ArrowUp')` on a number row with `disabled: true`, or after the menu closed → `spinKey` returns a value, `setNumber` → `write` returns early on `disabled`/`closed()`, yet `spin` returns true, so the host treats the key as consumed (preventDefault) though nothing moved. Should return false when the write is refused, as its doc says "False for any other key" and a refused step is no step.
- evidence: read
- severity: low
- fix: packages/menu/src/numberValues.ts, packages/menu/src/heldValues.ts
- size: function
- cause: write's refusal not reported back
- confidence: sure

## Pressing a different submenu row at the same level keeps the old child's panel rect for the diagonal allowance
- where: packages/menu/src/controller.ts:118 (openAt, via press) and :87 (set)
- scenario: stack `[2, null]` with level 1's panel registered by `setPanel(1, rectA)`; the user presses submenu row 4 at level 0 → `openAt` sets `[4, null]`, same length, so `set` prunes no panel and `panels.get(1)` is still `rectA` (the closed submenu's). Until the host calls `setPanel(1, …)` again, `headingIntoChild` builds its triangle toward where the old submenu was, deferring hovers that head there and not deferring ones heading to the real child. Hover-opening avoids it only because `hoverNow` first shortens the stack. `set` should drop panels at levels whose path changed, not only those past the new length.
- evidence: read
- severity: low
- size: line
- cause: panel pruning keyed on stack length only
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
