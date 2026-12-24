## A failed useMenus registration leaves earlier definitions mounted
- where: packages/routing/src/menus/MenuHostContext.tsx:18 (useMenus)
- scenario: While menu M is open, a component registers two contributions to M. The first adds a unique row and redraws successfully, then the second conflicts with an existing key and throws. The effect never returns cleanup and the first contribution remains registered after the component fails to mount.
- evidence: read
- severity: medium
- size: function
- cause: effect acquires releases without rolling back a partial registration
- confidence: sure

## A duplicate key in an unrelated menu blocks every menu lookup
- where: packages/routing/src/menus/menuHost.ts:100 (hostOver, pick)
- scenario: With no menu open, two components register contributions with the same key to menu M. Both registrations succeed. Opening a separate valid menu N by id throws while merging M, before N is looked up. The same failure affects hasDefinition and can prevent a displayed N from redrawing.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/pickMenu.ts
- size: design
- cause: full registry validation is deferred to every lookup and redraw
- confidence: sure

## A retained list row can edit or remove a different entry
- where: packages/routing/src/menus/compoundRows.ts:104 (listRows)
- scenario: A list holds Alice, Bob, and Carol. A pending edit to the second row, or its retained Remove callback, runs after the first entry is removed. Index 1 remains in bounds, so the edit applies to Carol or removes her. The stale callback should drop its operation when Bob has shifted to a different row.
- evidence: read
- severity: medium
- size: design
- cause: stale row validation checks only whether the index still exists
- confidence: sure

## A menu action group gives an action and a variant the same row key
- where: packages/routing/src/menus/resolveMenu.ts:191 (groupItems)
- scenario: An action group contains a New action with an A4 variant keyed `a4` and a separate action with id `new:a4`. An actions leaf expands both under the same menu row key. When a menu value edit redraws the menu, key-based focus carry can move from the second action to the first, so Enter runs the wrong action. Explicit action leaves already recognize this registry collision.
- evidence: read
- severity: medium
- size: function
- cause: expanded row identity uses the ambiguous registry lookup key
- confidence: sure

## An alias inside its target object makes menu resolution recurse indefinitely
- where: packages/routing/src/menus/resolveMenu.ts:239 (rowsOf)
- scenario: An Options object contains a shortcut alias configured with `of: 'options'`. Resolving a menu that draws Options opens the object schema, resolves the child alias to Options, and draws the same child again until a stack overflow. An alias expansion cycle should terminate just as a cycle consisting of aliases does.
- evidence: read
- severity: medium
- size: design
- cause: alias-chain cycle detection ends before recursive compound rendering begins
- confidence: sure

## Field references ignore a supplied section schema
- where: packages/routing/src/menus/resolveMenu.ts:271 (drawIn)
- scenario: A context menu uses an alias to a field reference in a property section passed as `over`. That section declares a numeric `data.width` member that the reference can name. Alias resolution finds the reference in the section, but the field picker then enumerates the menu schema instead. If the menu contains only the alias, the picker disappears without offering Width.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/compoundRows.ts
- size: function
- cause: field candidate enumeration accepts groups only and falls back to menu roots for sections
- confidence: sure

## A redraw can restore a menu closed by a resolver callback
- where: packages/routing/src/menus/menuHost.ts:129 (hostOver, redraw)
- scenario: A custom row resolver closes the host when the last selection disappears. A value write triggers redraw, the resolver calls close, and a static row still resolves. The old menu is restored by the pending redraw with no shown record, leaving a visible menu that no longer updates. A synchronous close during resolution should remain effective.
- evidence: read
- severity: medium
- size: function
- cause: redraw publishes a captured menu after calling user code without rechecking its identity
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

<!-- done: 7 findings, files read: 10 -->
