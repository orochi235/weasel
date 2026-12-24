## A failed menu registration leaves earlier registrations behind
- where: packages/routing/src/menus/MenuHostContext.tsx:18 (useMenus)
- scenario: While a menu is open, mount a component with two defs. The first adds a valid contribution and the second repeats one of its keys, so the second define throws during redraw. The effect never returns its cleanup and the first contribution remains registered after the component fails to mount.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/MenuHostContext.tsx
- size: function
- cause: partial registration without rollback
- confidence: sure

## Overlapping definitions for one menu can prevent an unrelated menu from opening
- where: packages/routing/src/menus/menuHost.ts:101 (hostOver)
- scenario: While no menu is open, register two contributions to the canvas context menu with the same child key. Both registrations return successfully. Then request a separate Help menu by id. The host merges every live definition before looking up Help and throws over the canvas menu's duplicate key, even though Help itself can be resolved.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/menuHost.ts
- size: function
- cause: eager merge across unrelated menu IDs
- confidence: sure

## Menu contributions can reuse a value path through sections
- where: packages/routing/src/menus/pickMenu.ts:34 (mergeMenuDefs)
- scenario: Two contributions to one id each put a boolean named checked under a differently named presentation section. Merge accepts both because it compares section keys. Both visible rows then have the same key and read and write checked, despite the merge contract requiring conflicting contributions to be rejected.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/resolveMenu.ts
- size: function
- cause: collision check uses presentation keys
- confidence: sure

## Putting a group's enabling switch in a section disables the switch itself
- where: packages/routing/src/menus/resolveMenu.ts:318 (groupRows)
- scenario: Give a menu root enableIf on an Enabled boolean and put that boolean with other fields in a presentation section. With Enabled false, the section inherits the disabled status and becomes an owner without the root's switch exception. Moving a switch into a section should keep it enabled while its neighbors stay disabled, as prefSectionOwner does for the same schema.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/resolveMenu.ts
- size: function
- cause: section traversal drops switch ownership
- confidence: sure

## A union variant's conditions do not apply to its menu fields
- where: packages/routing/src/menus/compoundRows.ts:190 (unionRows)
- scenario: Use a gradient union whose linear variant has enableIf on a separate editing toggle. When the stored value is linear and that toggle is false, the union submenu still offers an editable angle because it draws the bare children. The preference condition walk applies the variant's enableIf to those children. Variant showIf is likewise skipped.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/resolveMenu.ts
- size: function
- cause: variant owner discarded before drawing fields
- confidence: sure

## A read-only object can expose a writable switch
- where: packages/routing/src/menus/resolveMenu.ts:286 (drawIn)
- scenario: An object has readout true and enableIf on its own Enabled field, currently false. The compound passes off=true, which happens to match the disabled condition owner. The field walker then spares Enabled from that condition and draws it writable, even though the readout should prevent all writes. The same status comparison affects union fields and object items.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/compoundRows.ts
- size: design
- cause: condition disablement conflated with readout
- confidence: sure

## Field references ignore an explicitly supplied section schema
- where: packages/routing/src/menus/resolveMenu.ts:271 (drawIn)
- scenario: Use a menu schema holding only a field reference and supply a PrefSection through over with the selectable numeric fields. The resolver accepts that schema for aliases, but provides the menu roots to fieldRows, so the field submenu is empty. The same fields under a group in over are offered.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/compoundRows.ts
- size: function
- cause: field lookup drops section roots
- confidence: sure

## Enum entries in a list or map lose the labels identifying their entries
- where: packages/routing/src/menus/compoundRows.ts:107 (listRows)
- scenario: Show a list of two quality enum values or a map with Desktop and Mobile enum values. The submenu shows two identical Low/High radio sets without the position or map key in either set. The list and map give each item its identifying name but the writable enum rows omit it, so the user cannot identify the target by its label.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/valueRows.ts
- size: function
- cause: expanded rows discard entry names
- confidence: sure

## A field reference can throw when the menu contains a presentation section
- where: packages/routing/src/menus/compoundRows.ts:199 (fieldRows)
- scenario: Resolve a menu with a numeric field reference and a presentation section containing a number, using the menu as its own schema. fieldRows passes the root to prefLeaves, whose recursion treats every non-leaf child as a group and calls Object.entries on the section's absent children. The menu fails to resolve instead of offering the numeric field from the section's members.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/resolveMenu.ts, packages/prefs-schema/src/helpers.ts
- size: function
- cause: group-only traversal applied to menu schemas
- confidence: sure

## A union reached only through its enabling switch still allows changing variants
- where: packages/routing/src/menus/compoundRows.ts:179 (unionRows)
- scenario: A group's enableIf reads gradient.enabled and that field is false. The walker lets the gradient submenu open so Enabled can be turned on and disables its other fields. Linear and Radial remain enabled because their radio rows only consult the off flag for the whole submenu. Choosing another variant replaces the gradient while the group is disabled, even though only Enabled should be editable.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/resolveMenu.ts
- size: design
- cause: variant controls bypass switch-only status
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
