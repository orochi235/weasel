# Findings: area `menu`

## A host redraw (`setEntries`) while the pointer rests on a submenu row cancels its pending open, and the submenu never opens until the pointer moves
- where: packages/menu/src/controller.ts:191 (setEntries)
- scenario: pointer comes to rest on an enabled submenu row → `hoverNow` schedules `later('open', …, SUBMENU_OPEN_MS)`. Within those 200 ms the host redraws (any state change upstream, or a keepOpen item / held-value write elsewhere that re-renders entries) → `setEntries` calls `cancel()`, which drops the 'open' timer, and nothing reschedules it. With the pointer still, no further `hover` arrives, so the submenu stays closed indefinitely; it opens only after a mousemove re-enters `hoverNow`. The same `cancel()` + `deferred = null` drops a pending diagonal grace: a pointer that stopped on another row inside the triangle keeps the old submenu open and the highlight on the old row until it moves again. Expected: a redraw that keeps the hovered row (carryStack matches it by key) keeps the pending open/diagonal, re-targeted to the carried index, or restarts it.
- evidence: read
- severity: medium
- fix: packages/menu/src/controller.ts, packages/menu/src/carryStack.ts
- size: function
- cause: redraw cancels pending timers unconditionally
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
