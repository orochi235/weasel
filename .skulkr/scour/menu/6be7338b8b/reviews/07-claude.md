## A pointer change of level keeps the typeahead buffer, so the next key searches the new level with the old level's text
- where: packages/menu/src/controller.ts:118 (hoverNow), packages/menu/src/controller.ts:109 (openAt)
- scenario: at level 0 the user types "f" (buffer "f", highlight on "File…"), then within 500 ms the pointer hovers or presses a submenu row and its panel opens (`openAt` / `hoverNow` call `set` but leave `typed`). A letter or space typed next is taken by `planKey` as an extension of "f" over the submenu's rows: "o" searches "fo" there instead of starting a fresh search or reading an access letter, and a space extends "f " instead of choosing the highlighted row. Every keyboard path that moves the stack resets the buffer (`planKey` returns `EMPTY_TYPEAHEAD` when `keyStep` moves the stack, and on an access letter); the pointer paths never do.
- evidence: read
- severity: low
- fix: packages/menu/src/controller.ts
- size: line
- cause: typeahead buffer reset only on key-driven stack changes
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
