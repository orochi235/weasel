# Findings: menu

## A host redraw drops a pending hover-open or diagonal switch, and nothing re-arms it while the pointer rests
- where: packages/menu/src/controller.ts:183 (createMenuController → setEntries)
- scenario: The pointer comes to rest on a submenu row, which arms the 200 ms `open` timer. Within that window the host calls `setEntries`, which `ContextMenuHost` does on any change to `open.entries`, such as a live row's value or disabled state. `setEntries` calls `cancel()`, and `carryStack` keeps the row highlighted, so the submenu never opens until the pointer moves again. The diagonal case is the same: the pointer crossed onto row B toward an open child and stopped there. `setEntries` cancels the `diagonal` timer and sets `deferred = null`, so row A stays highlighted with its submenu open while the pointer sits on B. What should happen: a redraw keeps the pending open or deferral (re-armed against the carried stack) when the row it targets survives.
- evidence: read
- severity: low
- fix: packages/menu/src/controller.ts
- size: function
- cause: redraw cancels timers unconditionally
- confidence: sure

## Number, text and color rows keep their held value by entry identity, but a redraw carries rows over by `key`
- where: packages/menu/src/heldValues.ts:8 (createHeld)
- scenario: `setEntries` carries the highlight and the open submenus to the new entries by `key` (`carryStack`). The values held while the menu is open live in a `Map` keyed by the entry object, so every redraw with new entry objects drops them. Suppose a host builds entries whose `value` is what the row "held when the menu opened", as the `value` docs describe, and redraws for an unrelated reason (another row changed). Every number, text and color row that was edited then shows its opened value again. A `setNumber`/`setText` back to that opened value is also skipped as "unchanged" (`value === valueOf(e)`), so the user cannot write it. What should happen: held values follow the row's `key` across a redraw, the same way the stack does.
- evidence: read
- severity: low
- fix: packages/menu/src/heldValues.ts, packages/menu/src/numberValues.ts, packages/menu/src/controller.ts
- size: function
- cause: identity-keyed map vs key-carried stack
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
