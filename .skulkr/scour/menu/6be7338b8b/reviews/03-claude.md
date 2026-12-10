# Findings: menu

## An RTL menu wider than the viewport lands at two different x's depending on where it is anchored
- where: packages/menu/src/placement.ts:17 (flipOrShiftBack)
- scenario: bounds `{x: 0, width: 100}`, menu 150 wide, `dir: 'rtl'`. Anchored at x=200, the first branch
  (`at - len >= lo`: 50 ≥ 0) returns `Math.min(50, hi - len) = -50`, so the menu hangs past the left edge of
  bounds. Anchored at x=120, both branches fail and the fallback returns `Math.max(lo, hi - len) = 0`, at the left
  edge. One too-wide menu gets two answers in one function, chosen only by where the anchor is. The LTR mirror,
  `flipOrShift`, always lands at `lo`. Which edge RTL should favor is still open in `docs/unruled.md:1992`. Whichever
  edge it is, the first branch and the fallback should agree.
- evidence: read
- severity: low
- fix: packages/menu/src/placement.ts
- size: line
- cause: first branch missing the `Math.max(lo, …)` guard the fallback has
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
