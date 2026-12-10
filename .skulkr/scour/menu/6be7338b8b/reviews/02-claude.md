## A pointer move to another level keeps the typeahead buffer, so the next letter searches the old query in the new level
- where: packages/menu/src/controller.ts:118 (hoverNow), packages/menu/src/controller.ts:122 (openAt via later), packages/menu/src/controller.ts:168 (press)
- scenario: at level 0 the user types `s` (highlight lands on "Share", a submenu). The pointer rests on it and the
  submenu opens after `SUBMENU_OPEN_MS` (200 ms), or the user presses it; the stack is now `[share, null]`. Within
  `TYPEAHEAD_RESET_MS` they type `e` to reach "Email" in the submenu. `typed` still holds `"s"`, so `planKey` extends
  it to `"se"`, finds no row, misses the access letters, and the fallback `typeahead` searches `"se"` again: the key is
  swallowed and nothing is highlighted. The same happens when the pointer closes a submenu back to its parent
  level. The keyboard path resets the buffer whenever the stack changes (`keyPlan.ts:33`); the pointer path
  (`set` from `hoverNow`, `openAt`, `choose`) never touches `typed`. Expected: a change of level clears the search, as
  it does from the keyboard.
- evidence: read
- severity: low
- fix: packages/menu/src/controller.ts
- size: line
- cause: typeahead reset only on the key path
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
