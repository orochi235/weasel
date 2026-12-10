## `flipOrShiftBack`'s first branch has no lower clamp, so an RTL menu wider than its bounds is placed off the left edge
- where: packages/menu/src/placement.ts:18 (flipOrShiftBack)
- scenario: `placeMenu({ width: 150, height: 10 }, { x: 300, y: 0 }, { x: 0, y: 0, width: 100, height: 100 }, 'rtl')`: `at - len = 150 >= lo`, so it returns `min(150, hi - len) = -50`. The menu's left 50 px land outside `bounds`. The same over-wide menu takes a different answer on each path: the third branch returns `max(lo, hi - len) = 0`, and every `flipOrShift` branch clamps to `lo`. `placeMenuUnder` and `placeSubmenu` under `'rtl'` reach the same branch. To match the rest of the module, the first branch should be `Math.max(lo, Math.min(at - len, hi - len))`.
- evidence: read
- severity: low
- size: line
- cause: missing `Math.max(lo, …)` on the first branch
- confidence: sure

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
