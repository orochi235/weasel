## A failed menu registration leaves earlier registrations from the same hook installed
- where: packages/routing/src/menus/MenuHostContext.tsx:18 (useMenus)
- scenario: Mount a component whose first definition registers successfully and whose second duplicates a key in the currently open menu. The second define throws and React never receives the cleanup for the effect. The first definition stays registered after the component is gone. The failed effect should release all definitions it installed.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/MenuHostContext.tsx
- size: function
- cause: cleanup installed only after the whole registration batch succeeds
- confidence: sure

## One throwing release skips the remaining hook teardown
- where: packages/routing/src/menus/MenuHostContext.tsx:19 (useMenus)
- scenario: Register two menus through the hook. While the first menu is open, register two contributions with a duplicate key for a third menu. Those registrations succeed because the third menu is closed. Unmounting the hook now redraws the first menu, where merging the third menu throws, leaving the second menu registered. Teardown should release both registrations.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/MenuHostContext.tsx
- size: function
- cause: cleanup loop aborts on release error
- confidence: sure

## A duplicate in one menu blocks every other menu
- where: packages/routing/src/menus/menuHost.ts:101 (hostOver)
- scenario: Two tool or ambient contributions share a key in menu Edit while Edit is closed. Opening or probing an unrelated menu Help throws before lookup reaches Help because the host merges the entire registry. The collision should be reported for Edit without breaking Help.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/pickMenu.ts, packages/routing/src/menus/menuHost.ts
- size: design
- cause: global merge validation before menu selection
- confidence: sure

## A failed redraw on release leaves removed actions on screen
- where: packages/routing/src/menus/menuHost.ts:152 (hostOver)
- scenario: While Edit is open, register conflicting contributions for a closed menu, then release Edit's open contribution. The release removes its definition, but the redraw throws while merging the unrelated menu. current() still exposes the removed rows, and retrying the release cannot redraw because drop now returns false. The host should stop exposing the removed rows.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/menuHost.ts
- size: function
- cause: removal commits before a fallible refresh of the open snapshot
- confidence: sure

## Section members can bypass duplicate value-path validation across contributions
- where: packages/routing/src/menus/pickMenu.ts:34 (mergeMenuDefs)
- scenario: An ambient menu has a section named View with a boolean called snap, and a tool adds a top-level snap boolean to the same menu. The collision check sees View and snap, but both rendered rows have the key and write path snap. Separate settings end up editing the same value, and row focus can carry to the wrong control. The conflicting value paths should be rejected.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/pickMenu.ts
- size: function
- cause: comparison uses structural keys before section flattening
- confidence: sure

## An alias disappears when its target sits in a section of the same menu
- where: packages/routing/src/menus/resolveMenu.ts:228 (rowsOf)
- scenario: Put snap inside a section of a menu group and add a sibling alias with of set to snap. The section renders its boolean at snap, but prefLeafAt looks for snap in the group's direct children and the alias disappears. The alias should resolve the same path the menu renders.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/helpers.ts, packages/routing/src/menus/resolveMenu.ts
- size: function
- cause: alias lookup and menu drawing flatten sections differently
- confidence: sure

## Removing an entry from action settings can leave it in the triggered params
- where: packages/routing/src/menus/resolveMenu.ts:148 (settingsOf)
- scenario: A variant supplies a map setting with entries A and B in its params. Open its settings submenu and remove B. The map editor passes the whole remaining map with A, but the deep overlay over the variant params adds B back. The triggered params should contain only A.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/actionSettings.ts, packages/routing/src/menus/resolveMenu.ts
- size: design
- cause: whole-value edits treated as recursive patches
- confidence: sure

## Stale list rows can edit or remove a different entry after a deletion
- where: packages/routing/src/menus/compoundRows.ts:104 (listRows)
- scenario: Resolve a menu for three editable entries, then remove the first through another view of the same values. Set the original second row or use its Remove command. Index 1 still exists, so the original third entry receives the edit or is removed. The stale row should target its original entry or discard the edit.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/compoundRows.ts
- size: design
- cause: stale positional identity guarded only by length
- confidence: sure

## Clearable numbers cannot be cleared from a menu
- where: packages/routing/src/menus/valueRows.ts:88 (numberRows)
- scenario: Draw a clearable number, such as one declared with the labkit number builder's clearable() option, with a stored value. The menu gives the renderer only a numeric setter and drops the clearable option, so emptying the field cannot write undefined as declared by the schema.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/valueRows.ts, packages/menu/src/entries.ts
- size: design
- cause: menu number entry has no unset operation
- confidence: sure

## Editable enum rows drop the schema's access letter
- where: packages/routing/src/menus/valueRows.ts:54 (enumRows)
- scenario: Declare an enum with an access letter and render it first as a readout, then as editable. The readout carries the letter, but none of the editable radio rows does, so the letter no longer highlights the control. The editable rendering should provide an access target for the enum.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/valueRows.ts
- size: design
- cause: flattened radio rows discard leaf access metadata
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

<!-- done: 10 findings, files read: 10 -->
