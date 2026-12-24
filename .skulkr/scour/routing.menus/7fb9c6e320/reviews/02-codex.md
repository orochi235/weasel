## A failed menu registration leaves earlier registrations mounted
- where: packages/routing/src/menus/MenuHostContext.tsx:18 (useMenus)
- scenario: Mount a component declaring two contributions while their menu is open. The first contribution adds a fresh key and the second duplicates it. The second define throws and rolls back itself, but React never receives the effect cleanup, so the first contribution remains registered after the failed mount.
- evidence: read
- severity: medium
- size: function
- cause: cleanup is installed only after the whole registration loop succeeds
- confidence: sure

## Compound list and map submenus retain stray separators
- where: packages/routing/src/menus/compoundRows.ts:107 (listRows)
- scenario: Open a list submenu containing an enum item, or a map submenu containing two enum entries. Each enum contributes boundary separators, and an editable empty collection also puts a separator before Add. The collection passes these straight to the renderer, so it shows leading separators and can show consecutive separators. Other menu levels normalize these boundaries with tidy.
- evidence: read
- severity: low
- size: line
- cause: collection submenu entries bypass separator normalization
- confidence: sure

## A stale list row can edit the next entry after a removal
- where: packages/routing/src/menus/compoundRows.ts:104 (listRows)
- scenario: Retain the setter for the second entry of a three-entry list, then remove the first entry before invoking the setter. The second entry moved to index zero and the third moved to index one. The bounds check still succeeds and the old setter edits the third entry, although the row's original target has moved.
- evidence: read
- severity: medium
- size: function
- cause: stale list callbacks identify their targets only by index
- confidence: sure

## String rows bypass the schema's length limit
- where: packages/routing/src/menus/valueRows.ts:111 (stringRows)
- scenario: Draw a string preference with maxLength 3 and supply a stored value of "abcd", or enter "abcd" into its editable row. The row displays or forwards all four characters even though the schema documents that the field accepts at most three and longer stored values read truncated.
- evidence: read
- severity: medium
- size: function
- cause: raw strings bypass the schema's string reader and limit
- confidence: sure

## A collision in one menu prevents opening unrelated menus
- where: packages/routing/src/menus/menuHost.ts:100 (hostOver)
- scenario: While no menu is open, register two contributions to Edit with the same row key, then open an independently registered Help menu by id. The whole live set is merged before Help is selected, so the Edit collision throws out of the Help open even though its own schema is valid. The same failure affects hasDefinition and can prevent redrawing an already open Help menu.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/pickMenu.ts
- size: design
- cause: collision validation is coupled to merging every menu before selecting a candidate
- confidence: sure

## A collection gate disables the entry field needed to turn it on
- where: packages/routing/src/menus/resolveMenu.ts:277 (drawIn)
- scenario: Give a list containing an object entry an enableIf that reads its first entry's boolean, for example rows.0.on, and start with that boolean false. The collection passes its disabled state to the entry as an inherited gate. The entry owner retains only its item's enableIf, so the route to rows.0.on is lost and its boolean stays disabled. The prefs switch rules spare the field read by the collection gate.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/compoundRows.ts
- size: design
- cause: entry rendering replaces the collection's switch owner
- confidence: sure

## A section inside an object blocks the switch it contains
- where: packages/routing/src/menus/resolveMenu.ts:318 (groupRows)
- scenario: Define an object enabled by settings.on and put its on boolean in an inline section inside the object. When on is false, groupRows gives the section the disabled owner's status without checking whether a member is the switch. The section adds no path segment, so settings.on should stay enabled just as it does when authored directly inside the object.
- evidence: read
- severity: medium
- size: function
- cause: section traversal omits the schema helper that preserves switch ownership through sections
- confidence: sure

## Removing an already absent map key still writes the entire map
- where: packages/routing/src/menus/compoundRows.ts:159 (mapRows)
- scenario: Retain the Remove row for a map entry, remove the same key through another surface, and invoke the old row. It sends an unchanged copy of the map through onChange. In an action settings menu this can invoke an action for a removal that never happened. An absent target should drop the write, as collection field edits already do.
- evidence: read
- severity: low
- size: line
- cause: remove callback does not recheck key existence
- confidence: sure

## Union variant gates are ignored when drawing its fields
- where: packages/routing/src/menus/compoundRows.ts:190 (unionRows)
- scenario: Give a union's object variant an enableIf tied to a separate lock preference. Select that variant and switch on the lock before opening the menu. The fields remain writable because unionRows hands the renderer the variant's children and the union's disabled flag, without consulting the held variant's own condition.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/resolveMenu.ts
- size: function
- cause: rendering the variant's children skips its owner status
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
<!-- done: 9 findings, files read: 10 -->
