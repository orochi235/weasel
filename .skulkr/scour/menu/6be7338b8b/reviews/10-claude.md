## A redraw through `setEntries` drops every value set while the menu is open, so number, text and color rows can snap back
- where: packages/menu/src/heldValues.ts:8 (createHeld), packages/menu/src/controller.ts:189 (setEntries)
- scenario: open a menu with a number row `{ key: 'zoom', value: 8 }`, step it to 10 with `+` (held map: oldEntry → 10). The host redraws, as `OpenPanels` in packages/ui/src/components/Menu/ContextMenuHost.tsx now does whenever `open.entries` changes, and passes a rebuilt entry `{ key: 'zoom', value: 8 }`. This can happen because the host's snapshot is stale, or because the model applies the write later, or because the redraw was for something else entirely. `numberValue(newEntry)` returns 8, because `held` is keyed by entry object identity and the new object has no record, and the next `+` steps from 8 and writes 9. The controller's own contract (`numberValue`: "the last value set while the menu is open, else the one it opened with") says 10. `setEntries` carries the highlight across by `key`, but the held values don't come with it. Text and color rows behave the same way.
- evidence: read
- severity: medium
- fix: packages/menu/src/heldValues.ts, packages/menu/src/numberValues.ts, packages/menu/src/controller.ts
- size: function
- cause: held values keyed by entry identity, not row key
- confidence: likely

## `setEntries` cancels a pending submenu open, so a submenu under a resting pointer never opens while the host keeps redrawing
- where: packages/menu/src/controller.ts:191 (setEntries)
- scenario: the pointer rests on a submenu row, so `hoverNow` arms `later('open', …, SUBMENU_OPEN_MS)`. Before 200 ms pass, the host calls `setEntries`, for example after a live value or an enablement change. `setEntries` calls `cancel()`, and the row stays highlighted (carryStack keeps it), but nothing arms the timer again until a later pointer move reaches `hover`. A pointer that holds still waits forever, and if redraws keep arriving faster than every 200 ms the submenu can't open even on hover. A pending diagonal deferral (`deferred`) is dropped the same way, so the old submenu stays open over the row the pointer moved to. A carried-over row should keep its pending open (or have it re-armed) when it is still a submenu that opens.
- evidence: read
- severity: low
- size: function
- cause: redraw cancels timers for rows it kept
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

<!-- done: 2 findings, files read: 15 -->
