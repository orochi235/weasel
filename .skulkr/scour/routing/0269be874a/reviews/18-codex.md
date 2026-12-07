## Debug logging throws when browser policy blocks storage
- where: packages/routing/src/dlog.ts:41 (read)
- scenario: A sandboxed iframe with a unique origin calls dlog or dwarn. Reading the localStorage global can throw SecurityError during the typeof expression, before the try block. Logging should stay disabled and let the caller continue.
- evidence: read
- severity: medium
- fix: packages/routing/src/dlog.ts
- size: line
- cause: storage accessor outside exception handler
- confidence: sure

## Paste drops explicitly present empty text flavors
- where: packages/routing/src/ingestion/ingestItems.ts:159 (itemsFromClipboardData)
- scenario: An admitted custom clipboard flavor uses an empty string as its payload. Paste drops the flavor after getData returns the empty string, while the same drop preserves it. A paste handler matching that flavor should receive the item.
- evidence: read
- severity: low
- fix: packages/routing/src/ingestion/ingestItems.ts
- size: function
- cause: payload truthiness used as flavor presence
- confidence: sure

## Menu conditions on the root group are skipped
- where: packages/routing/src/menus/resolveMenu.ts:310 (resolveSchemaMenu)
- scenario: A menu root has showIf referencing a false preference. Resolving it still produces visible actionable rows because only the root's children are walked under an unconditional owner. A root enableIf is skipped the same way, including in action settings menus.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/resolveMenu.ts
- size: function
- cause: conditional schema root replaced with unconditional owner
- confidence: sure

## Aliased menu rows bypass the target's visibility and enablement
- where: packages/routing/src/menus/resolveMenu.ts:206 (rowsOf)
- scenario: An alias points to a setting inside a group disabled by an off switch. The alias draws the setting as editable and writes it, even though the target is disabled in its own group. A hidden target can likewise be shown. The prefs status helper narrows the alias by the target's conditions and its ancestors.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/resolveMenu.ts
- size: function
- cause: alias rendering resolves the target leaf without resolving its status
- confidence: sure

## Menu action groups discard their declared ordering
- where: packages/routing/src/menus/resolveMenu.ts:184 (rowsOf)
- scenario: Register two actions A then B in a group and declare order B then A on the action group leaf. The menu still lists A then B. PrefActions.order should control the order, with unlisted actions following.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/resolveMenu.ts
- size: function
- cause: action expansion reads only the group field
- confidence: sure

## Action menu leaves ignore their explicit shortcut labels
- where: packages/routing/src/menus/resolveMenu.ts:85 (itemOf)
- scenario: A pref action names an action and declares a shortcut label for a host-provided binding. The menu displays the action's default shortcut or nothing. It should display the leaf's explicit shortcut, as specified by PrefAction.shortcut.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/resolveMenu.ts
- size: function
- cause: row construction reads only the registry shortcut
- confidence: sure

## Action menu leaves drop their explicit icon
- where: packages/routing/src/menus/resolveMenu.ts:170 (actionRows)
- scenario: An action has a generic registry icon and a menu leaf declares a contextual icon. The row ignores the leaf's icon and uses the registry one, including when the action opens a settings submenu.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/resolveMenu.ts
- size: function
- cause: icon override omitted from row construction
- confidence: sure

## List and map menu entries skip their item conditions
- where: packages/routing/src/menus/resolveMenu.ts:240 (drawIn)
- scenario: A list's item schema has an enableIf reading a global lock or a from-item flag. The menu draws each entry as editable when the condition fails, because it passes the item straight to leafRows, bypassing the status check. The same path ignores an item's showIf.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/resolveMenu.ts, packages/routing/src/menus/compoundRows.ts
- size: function
- cause: direct item rendering skips the condition walk
- confidence: sure

## A compound switch can enable unrelated sibling fields
- where: packages/routing/src/menus/resolveMenu.ts:242 (drawIn)
- scenario: A group is disabled until its config.enabled field is turned on. prefStatusIn spares the config object so its switch can be reached, but the menu then draws all of config's fields as enabled, including config.width. Only the path to the switch should be spared.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/resolveMenu.ts, packages/routing/src/menus/compoundRows.ts
- size: design
- cause: compound drawing loses the conditional owner and its switch path
- confidence: sure

## Merging menus changes the storage paths of overlapping value rows
- where: packages/routing/src/menus/pickMenu.ts:40 (mergeMenuDefs)
- scenario: Two contributions to one menu both put a value leaf at grid. The second is assigned a synthetic grid~1 key and resolves its reader and writer at grid~1. It shows an unset value and edits the synthetic path instead of the declared preference.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/pickMenu.ts, packages/routing/src/menus/resolveMenu.ts
- size: design
- cause: unique row keys also become storage paths
- confidence: sure

## Menu redraw bypasses the original hit condition
- where: packages/routing/src/menus/menuHost.ts:131 (hostOver.open)
- scenario: An ambient menu is id-only and a same-id tool contribution adds when for a shape. Open the combined menu by clicking that shape and release the tool's definition. Redraw forces an explicit id lookup, so the ambient menu stays visible on a hit it no longer matches. The original hit should be evaluated again.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/menuHost.ts
- size: function
- cause: redraw converts hit requests into explicit id requests
- confidence: sure

## Element size misses border-only resizes
- where: packages/routing/src/viewport/useElementSize.ts:49 (elementSizeStore)
- scenario: A fixed content-box element gains a thicker border, for example when focused. The hook measures its outer layout box, but watches the observer's default content box and skips measuring when the ref still holds the same element. Its reported outer size stays stale.
- evidence: read
- severity: medium
- fix: packages/routing/src/viewport/useElementSize.ts
- size: line
- cause: observer and measurement use different boxes
- confidence: sure

## Transformed element measurements round away fractional layout sizes
- where: packages/routing/src/viewport/clientToCanvas.ts:21 (layoutBoxOf)
- scenario: A stage scales a canvas whose layout width is 100.4 CSS pixels by 2. The client rect is 200.8 and offsetWidth rounds to 100, so layoutBoxOf divides by 2.008 and reports 100. The same canvas without the transform reports 100.4. The transform should leave its CSS-pixel dimensions and conversion scale intact.
- evidence: read
- severity: low
- fix: packages/routing/src/viewport/clientToCanvas.ts, packages/gestures/src/ui/clientScale.ts
- size: function
- cause: scale inferred using rounded offset dimensions
- confidence: sure

## Unmounting a canvas can erase a newer imperative selection
- where: packages/routing/src/ambient/SelectionContext.tsx:135 (usePublishSelection)
- scenario: A canvas publishes [x]. A separate component then calls the public publishSelection([x]) and remains mounted. Unmount the canvas. Cleanup sees the same serialized value and clears the slot, even though the last write came from the remaining component. An identical write should transfer ownership without forcing a render.
- evidence: read
- severity: low
- fix: packages/routing/src/ambient/SelectionContext.tsx
- size: function
- cause: cleanup infers writer identity from serialized content
- confidence: sure

## Route diagnostics crash on legal binding parameters
- where: packages/routing/src/contributions/useContributions.ts:179 (useRouteConflictReport)
- scenario: An app passes a bigint document revision as a plain binding param, or passes a cyclic object as a behavior. Both values can be carried by the binding API. In development the hook's effect throws from JSON.stringify and can unmount the canvas. Diagnostics should accept the same binding payloads as dispatch.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/useContributions.ts
- size: function
- cause: binding signature assumes arbitrary payloads are JSON
- confidence: sure

## Route conflict checks miss a binding that starts sharing a predicate
- where: packages/routing/src/contributions/useContributions.ts:161 (useRouteConflictReport)
- scenario: Two ambient bindings share a route except for their predicate targets. The app updates the second binding to use the first binding's predicate. Reflection now considers the targets identical, but the hook serializes both functions to the same marker and skips checking the updated bindings.
- evidence: read
- severity: low
- fix: packages/routing/src/contributions/useContributions.ts
- size: function
- cause: conflict signature drops predicate identity
- confidence: sure

## Rebinding an offhand hold to a modifier leaves tool gestures blocked
- where: packages/routing/src/contributions/assemble.ts:27 (scopeBindings)
- scenario: Override the Space-for-hand binding by its stable tool.offhand.hand id with a Shift keyHeld spec that accepts Shift. Holding Shift engages hand, but its unmodified drag still rejects Shift, because scopeBindings relaxes only the modifier named by the original offhand declaration. The drag should work while the effective hold key is down.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/assemble.ts, packages/routing/src/interactions/actions/toolOffhand.ts
- size: design
- cause: modifier relaxation derives from the authored trigger instead of the actual hold
- confidence: sure

## Menu action rows ignore their declared pressed-state condition
- where: packages/routing/src/menus/resolveMenu.ts:88 (itemOf)
- scenario: A registered toggle action has no active predicate and the pref action names a true activeIf condition. The menu row has no check mark, even though the schema says the row is pressed. The action predicate should be the fallback when no activeIf is supplied.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/resolveMenu.ts
- size: function
- cause: menu checks the action predicate alone
- confidence: sure

## Files read

packages/routing/src/ambient/PointerContext.tsx
packages/routing/src/ambient/SelectionContext.tsx
packages/routing/src/contributions/assemble.ts
packages/routing/src/contributions/eligibility.ts
packages/routing/src/contributions/heldModifier.ts
packages/routing/src/contributions/index.ts
packages/routing/src/contributions/merge.ts
packages/routing/src/contributions/modeShortcuts.ts
packages/routing/src/contributions/types.ts
packages/routing/src/contributions/useContributions.ts
packages/routing/src/dlog.ts
packages/routing/src/eligibility/deviceProfile.ts
packages/routing/src/eligibility/exclusive.ts
packages/routing/src/eligibility/index.ts
packages/routing/src/eligibility/rule.ts
packages/routing/src/eligibility/ruleCtx.ts
packages/routing/src/index.ts
packages/routing/src/ingestion/ingestItems.ts
packages/routing/src/internal.ts
packages/routing/src/kitSettings.ts
packages/routing/src/menus/MenuHostContext.tsx
packages/routing/src/menus/compoundRows.ts
packages/routing/src/menus/menuHost.ts
packages/routing/src/menus/paths.ts
packages/routing/src/menus/pickMenu.ts
packages/routing/src/menus/resolveMenu.ts
packages/routing/src/menus/separators.ts
packages/routing/src/menus/types.ts
packages/routing/src/menus/valueRows.ts
packages/routing/src/pbt.fixture.ts
packages/routing/src/react.ts
packages/routing/src/testing/registerAction.tsx
packages/routing/src/viewport/clientToCanvas.ts
packages/routing/src/viewport/useElementSize.ts
packages/routing/src/vocabulary.ts

<!-- done: 18 findings, files read: 35 -->
