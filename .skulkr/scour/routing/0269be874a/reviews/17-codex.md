## Identical older selections can displace the most recent live publisher during fallback
- where: packages/routing/src/ambient/SelectionContext.tsx:138 (usePublishSelection)
- scenario: Canvas A publishes [x], B publishes [y], then C publishes [x]. Unmount C and the slot stays on A's [x], although B is the most recent live publisher. The same-content early return takes precedence over publish order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection contents used as publisher identity
- confidence: sure

## Paste drops an explicitly present empty string flavor
- where: packages/routing/src/ingestion/ingestItems.ts:159 (itemsFromClipboardData)
- scenario: An app permits a custom clipboard MIME and uses an empty string as its marker. Pasting a clipboard containing that MIME yields no item, while dropping the same flavor produces a string item. The flavor is present in clipboardData.types and should be distinguishable from an absent flavor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: empty payload conflated with missing flavor
- confidence: sure

## List and map entries ignore conditions declared on their item schema
- where: packages/routing/src/menus/resolveMenu.ts:241 (drawIn)
- scenario: Give a list or map item an enableIf rule controlled by a setting and set that setting false. The menu still draws the item as editable. The direct draw.leaf path creates a context with the entry but bypasses the condition checks in groupRows. An item-level showIf is also bypassed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: item rendering bypasses schema status evaluation
- confidence: sure

## Schema root conditions are ignored when resolving menus
- where: packages/routing/src/menus/resolveMenu.ts:310 (resolveSchemaMenu)
- scenario: Resolve a group whose root showIf is false against src.values. The menu still exposes its rows because groupRows starts with the unconditional ROOT owner. A root enableIf is likewise ignored, including in action settings submenus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root owner seeded without root schema status
- confidence: sure

## A menu alias bypasses the target's visibility and enabled conditions
- where: packages/routing/src/menus/resolveMenu.ts:207 (rowsOf)
- scenario: Alias a writable leaf hidden or disabled by its own condition or by its parent group. The target is hidden or disabled at its normal location, but its alias is editable because alias rendering carries only its own off flag into leafRows. The prefs schema's prefAliasStatus accounts for the target's conditions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target status omitted during alias resolution
- confidence: sure

## Editing a fallback union variant discards values from the union default
- where: packages/routing/src/menus/compoundRows.ts:173 (unionRows)
- scenario: A union defaults to {type: 'linear', angle: 45, spread: 20}, with a linear variant default of {angle: 0, spread: 10}. With no stored value, the menu selects linear but displays the variant's values. Editing angle then writes spread 10. A missing or invalid stored tag should read as the union default and preserve its spread when editing angle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: variant initializer used in place of union fallback
- confidence: sure

## Scaled-to-zero elements yield NaN layout dimensions
- where: packages/routing/src/viewport/clientToCanvas.ts:22 (layoutBoxOf)
- scenario: Measure a mounted 300px panel during an entrance animation starting at scaleX(0). Its client width is zero and its offsetWidth is positive, so clientScaleOf returns zero and layoutBoxOf returns NaN width. useElementSize publishes the invalid width and the transform can animate to a visible scale without a layout resize to refresh it.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/clientScale.ts
- size: function
- cause: layout size recovered by dividing through a singular transform
- confidence: sure

## Action settings can undo an earlier edit in the same open submenu
- where: packages/routing/src/menus/resolveMenu.ts:112 (settingsOf)
- scenario: An action's settings have an object with numeric fields x and y, both zero. Change x to 5 and then y to 7 while the submenu stays open. The object setter replaces the whole compound value using the snapshot taken at open, so the second change passes {x: 0, y: 7}. Both edits should persist.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edit-time compound reads use the initial action settings snapshot
- confidence: sure

## Border-only resizes leave the reported element size stale
- where: packages/routing/src/viewport/useElementSize.ts:49 (elementSizeStore)
- scenario: A content-box-sized panel changes from a 1px to a 4px border through CSS, without a React render. The hook measures the border box but observes the default content box, so no resize callback updates the exposed dimensions.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: observed and measured boxes differ
- confidence: sure

## Debug logging throws when the browser denies storage access
- where: packages/routing/src/dlog.ts:41 (read)
- scenario: Call dlog from a sandboxed iframe with an opaque origin. The browser's localStorage getter throws SecurityError during the typeof check, before the try block. An unavailable storage flag should leave tracing off.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: throwing storage getter accessed outside the guard
- confidence: sure

## Hit-opened menus can switch to definitions that no longer match their hit
- where: packages/routing/src/menus/menuHost.ts:131 (hostOver)
- scenario: An ambient id-only menu gains a hit condition from the active tool's definition of the same id. Open it by right-click and unregister the tool definition. Refresh forces an id lookup, leaving the ambient rows open even though that menu no longer matches the hit and has(req) returns false.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: refresh discards the original hit-based selection
- confidence: sure

## A generated menu separator can move a real child's value path
- where: packages/routing/src/menus/pickMenu.ts:38 (mergeMenuDefs)
- scenario: Merge a menu containing ordinary keys with a second contribution whose unique writable child is named ~sep1. The generated separator takes ~sep1 before the children are added, so the control is moved to ~sep1~1 and reads and writes the wrong preference path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: synthetic keys allocated before authored keys are reserved
- confidence: sure

## Development conflict checking can crash on valid binding parameters
- where: packages/routing/src/contributions/useContributions.ts:179 (useRouteConflictReport)
- scenario: Pass a binding with an opaque live object in opts.params, such as a cyclic model, or a bigint value. BindingOptions permits those values inside its parameter record, but JSON.stringify throws in the development effect before reporting conflicts. The conflict check should be able to inspect the binding without serializing arbitrary parameter values.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: diagnostic signature serializes opaque action inputs
- confidence: sure

## Compound menu fields lose the exemption that keeps a disabling switch usable
- where: packages/routing/src/menus/resolveMenu.ts:244 (drawIn)
- scenario: Give a group enableIf on options.enabled and make options an object containing enabled and opacity. With enabled false, prefStatusIn spares the options object so the switch can be reached. The menu drops the switch owner when descending into that object, making opacity editable too. Only the switch should remain editable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compound descent discards the ancestor switch constraint
- confidence: sure

## Specialized clipboard flavor names are normalized on admission but not at paste lookup
- where: packages/routing/src/ingestion/ingestItems.ts:158 (itemsFromClipboardData)
- scenario: Admit application/x-widget and paste a DataTransfer whose string type is application/x-widget;version=1. Drop normalizes and keeps that exact offered type, while paste only calls getData with the bare MIME and loses the payload. Paste needs to read the offered flavor and emit its normalized name.
- evidence: read
- severity: low
- fix:
- size: function
- cause: normalized output MIME reused as the raw clipboard lookup key
- confidence: sure

## Enabling a keymap with an empty id produces inconsistent live scope
- where: packages/routing/src/contributions/assemble.ts:78 (assembleEntries)
- scenario: An open keymap reports id '' and its entry is marked keymap. liveScope accepts it when passed openKeymap: '' directly. Passing the same id through assembleEntries omits it, so assembling overlays or bindings treats the open entry as closed. The keymap factory accepts a string and does not reject the empty id.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truthiness check discards a valid string id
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

<!-- done: 16 findings, files read: 35 -->
