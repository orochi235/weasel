## Spinning a number row that holds no value starts from `min` and skips it: the first step up lands on `min + step`
- where: packages/menu/src/numberValues.ts:28 (createNumberValues → spin)
- scenario: a number row with `value: undefined` (a mixed selection) and `min: 1`, `step: 1`. ArrowUp or `+` calls `spinKey('ArrowUp', 1, …)` and writes 2, so the bound itself is never reached by stepping up from empty. With `min: 5`, the first step writes 6. A spin button with no value counts from 0 and clamps, which lands on `min`. The base should be one the step then clamps to, e.g. step from `min - step` or clamp `spinKey(key, 0, …)`.
- evidence: read
- severity: low
- fix: packages/menu/src/numberValues.ts
- size: line
- cause: empty value seeded with min before stepping
- confidence: likely

## `spin` reports a key as handled on a disabled row or a closed menu even though nothing changes
- where: packages/menu/src/numberValues.ts:27 (createNumberValues → spin)
- scenario: a renderer passes ArrowUp on a disabled number row (or after the menu closed) to `controller.spin`. `spinKey` returns a number, `setNumber` → `write` returns early because `e.disabled`/`closed()`, but `spin` still returns `true`, so the host calls preventDefault on a key that did nothing. The interface says spin is false for any key that is not a spin key. It should return false when the write is refused.
- evidence: read
- severity: low
- fix: packages/menu/src/numberValues.ts, packages/menu/src/heldValues.ts
- size: function
- cause: write's refusal not reported to spin
- confidence: sure

## A typed key that misses cancels a pending hover-open, so the submenu under a resting pointer never opens
- where: packages/menu/src/controller.ts:142 (createMenuController → key)
- scenario: the pointer rests on a submenu row, which arms the 200 ms `open` timer. Within that time the user types a letter that matches no row. `planKey` returns a non-null plan with the stack unchanged, and `key()` calls `cancel()`, which drops the open timer. The pointer stays on the row, but nothing re-arms the timer until it moves, so the submenu never opens. `cancel()` should run only when the plan moves the stack or has an effect.
- evidence: read
- severity: low
- size: line
- cause: unconditional cancel on every handled key
- confidence: sure

## The diagonal allowance measures from a stale pointer position after the keyboard opened the submenu
- where: packages/menu/src/controller.ts:150 (createMenuController → hover, headingIntoChild)
- scenario: the pointer last moved over row 1 of level 0, which sets `lastPoint`. The user presses ArrowDown to row 3, a submenu, then ArrowRight to open it. Now the pointer moves a pixel onto row 2. `headingIntoChild` builds its triangle from the old row-1 point to the child's near edge, row 2 lies inside it, and the hover is deferred. The highlight stays on row 3 for `DIAGONAL_GRACE_MS` instead of following the pointer. Nothing about this movement was heading for the submenu. `key()` (or opening a level from the keyboard) should clear `lastPoint`.
- evidence: read
- severity: low
- size: line
- cause: lastPoint not reset when the keyboard moves the stack
- confidence: likely

## `flipOrShiftBack` places a menu wider than the bounds before `lo` when the anchor is past `hi`, where its own fallback pins it at `lo`
- where: packages/menu/src/placement.ts:18 (flipOrShiftBack)
- scenario: `placeMenuUnder(..., dir: 'rtl')` with `bounds.x = 0`, `bounds.width = 100`, a button whose right edge is at 300 (scrolled partly off), and a menu 150 wide. The first branch sees `300 - 150 >= 0` and returns `min(150, 100 - 150) = -50`, so the menu's start is cut off. The final branch and the mirror `flipOrShift` both answer `max(lo, hi - len) = 0` for a menu longer than the span. The first branch needs the same `Math.max(lo, …)`.
- evidence: read
- severity: low
- size: line
- cause: missing lo clamp in the first branch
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

<!-- done: 5 findings, files read: 15 -->
