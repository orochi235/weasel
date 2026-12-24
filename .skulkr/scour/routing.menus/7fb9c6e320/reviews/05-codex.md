## A failed menu effect leaves earlier definitions registered
- where: packages/routing/src/menus/MenuHostContext.tsx:18 (useMenus)
- scenario: With a menu open, mount a component whose first definition adds valid rows and whose second definition collides with a key already in that menu. The second define throws and rolls back itself, but the effect never returns the releases, so the first definition remains visible and registered after the component fails to mount.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: effect acquires registrations before establishing rollback
- confidence: sure

## Merging menus misses value-path collisions inside sections
- where: packages/routing/src/menus/pickMenu.ts:34 (mergeMenuDefs)
- scenario: An ambient menu declares a top-level boolean named guides and an active tool contributes an inline View section with a guides member to the same menu. Merge accepts the distinct top-level keys, but both boolean rows resolve with key and value path guides. The tool row reads and changes the ambient row's value, and both rows have the same renderer key. The merge should catch the collision it promises to reject.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: collision check ignores sections' transparent value paths
- confidence: sure

## A field picker throws when its menu schema contains a section
- where: packages/routing/src/menus/compoundRows.ts:199 (fieldRows)
- scenario: Draw a menu with a field-reference leaf and a section containing a boolean preference, with a values reader installed. The picker enumerates the raw menu schema using prefLeaves, which walks non-leaves as groups with children. A section has members, so the walk throws instead of offering the boolean at its section-transparent path.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: field picker walks raw sections as ordinary groups
- confidence: sure

## A menu section traps the switch that enables its parent
- where: packages/routing/src/menus/resolveMenu.ts:318 (groupRows)
- scenario: Give the menu root enableIf on an Enabled boolean and place that boolean inside an inline section with an Opacity control. When Enabled is false, the section inherits the disabled status without carrying the root as its switch owner. The boolean is disabled along with Opacity, so the menu cannot turn itself back on.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: section traversal drops the enclosing switch owner
- confidence: sure

## Empty editable lists and maps open with a leading separator
- where: packages/routing/src/menus/compoundRows.ts:112 (listRows), packages/routing/src/menus/compoundRows.ts:151 (mapRows)
- scenario: Open an editable list or map whose current value is empty. The submenu starts with a separator followed by Add, because the separator is inserted even when there are no entry rows and this submenu's entries bypass tidy. The Add row should be first.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: unconditional separator before editing controls
- confidence: sure

## Files read

packages/routing/src/menus/MenuHostContext.tsx
packages/routing/src/menus/compoundRows.ts
packages/routing/src/menus/itemsNamed.ts
packages/routing/src/menus/menuHost.ts
packages/routing/src/menus/paths.ts
packages/routing/src/menus/pickMenu.ts
packages/routing/src/menus/resolveMenu.ts
packages/routing/src/menus/separators.ts
packages/routing/src/menus/types.ts
packages/routing/src/menus/valueRows.ts

<!-- done: 5 findings, files read: 10 -->
