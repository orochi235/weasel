## Removing the current selection publisher can skip the most recent live selection
- where: packages/routing/src/ambient/SelectionContext.tsx:138 (usePublishSelection)
- scenario: Canvases A, B, and C publish [x], [y], and [x] in that order. Unmount C. A's matching selection makes cleanup keep [x], although B is the most recent remaining publisher and the context's last-writer fallback should display [y].
- evidence: read
- severity: medium
- fix:
- size: function
- cause: content equality used as a proxy for publisher recency
- confidence: sure

## Debug logging can throw when browser storage is denied
- where: packages/routing/src/dlog.ts:41 (read)
- scenario: A canvas runs in an iframe sandboxed without allow-same-origin. Its first debug check accesses the throwing localStorage getter in the typeof expression, outside the catch, so a debug call can interrupt normal application work instead of treating tracing as disabled.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: storage getter outside exception guard
- confidence: sure

## Paste drops admitted string flavors whose advertised MIME needs normalization
- where: packages/routing/src/ingestion/ingestItems.ts:158 (itemsFromClipboardData)
- scenario: Paste clipboard data advertising text/plain;charset=utf-8 with a nonempty string. The function asks the transfer for text/plain only, so an exact-type transfer returns an empty string and the content disappears. Dropping the same flavor reads the advertised item and emits the normalized text/plain MIME.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: normalized MIME used for raw clipboard lookup
- confidence: sure

## List and map item rows bypass their own visibility and enable conditions
- where: packages/routing/src/menus/resolveMenu.ts:240 (drawIn)
- scenario: Give a numeric list item enableIf pointing at an application setting that is currently false. The list item draws as editable because the direct leafRows call only carries the parent's disabled flag. The same condition on an ordinary number leaf disables it through groupRows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compound item rendering bypasses preference status evaluation
- confidence: sure

## Consecutive edits to an action settings object can restore an earlier field value
- where: packages/routing/src/menus/resolveMenu.ts:110 (settingsOf)
- scenario: Resolve an action settings submenu containing an object with width 1 and height 2. Use its row setters to change width to 3 and then height to 4 with the same resolved rows. The second trigger receives width 1 and height 4 because the object setter rebuilds from the settings snapshot taken when the menu opened. Both edits should survive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whole-object writes assembled from a frozen settings snapshot
- confidence: sure

## A duplicate menu schema key redirects a value row to a different preference
- where: packages/routing/src/menus/pickMenu.ts:40 (mergeMenuDefs)
- scenario: Ambient and active tool contributions to the same menu each place a boolean at snap, both intended to read and write the shared snap setting. The tool row becomes snap~1, so it reads unchecked and writes snap~1 while the ambient row continues to use snap.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/resolveMenu.ts
- size: design
- cause: collision suffix used for both row identity and preference path
- confidence: sure

## A stale paint color row can write a gradient carrying an unused color
- where: packages/routing/src/menus/compoundRows.ts:214 (paintRows)
- scenario: Open a color row for a solid paint, replace the paint with a linear gradient through another control, then set the still-open color row. The setter copies the latest gradient including its kind and stops and adds color, leaving the paint a gradient. It should apply a valid solid paint or decline the stale edit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: writer merges into the live paint without checking its kind
- confidence: sure

## Zero-scale elements produce a NaN layout size and coordinate conversion
- where: packages/routing/src/viewport/clientToCanvas.ts:22 (layoutBoxOf)
- scenario: A mounted 100px-wide workspace is temporarily hidden with transform: scaleX(0). Its client width is zero and its offsetWidth remains 100, so clientScaleOf reports x scale zero. layoutBoxOf divides zero by zero and useElementSize can deliver NaN instead of the unchanged CSS layout width.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/clientScale.ts
- size: function
- cause: singular visual scale used as a layout divisor
- confidence: sure

## A border-only resize leaves the measured element size stale
- where: packages/routing/src/viewport/useElementSize.ts:49 (elementSizeStore)
- scenario: Observe a content-box element with 100px content width and change its horizontal border from 1px to 4px via a CSS class outside the hook's component. The measured border-box width should change from 102px to 108px, but the default content-box observation sees the same 100px and does not trigger a measurement.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: observed box differs from measured box
- confidence: sure

## Sibling contribution registries hide each other's offhand shortcuts
- where: packages/routing/src/contributions/useContributions.ts:231 (useOffhandAction)
- scenario: Mount two useContributions callers under one ActionsProvider, one with a Space-held hand tool and another with an L-held loupe. Each pushes an action with id tool.offhand, and the provider reads only the top descriptor for that id. The second registration hides the first tool's Space binding until it releases.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: per-caller binding lists registered under one layered action id
- confidence: sure

## An offhand modifier rebind can engage a tool whose gestures then cannot match
- where: packages/routing/src/contributions/assemble.ts:27 (scopeBindings)
- scenario: A tool declares offhand Shift and an ordinary drag binding. Rebind tool.offhand for that tool to Alt. Alt engages the tool through the override, but scopeBindings loosens Shift from the authored eligibility. The drag still forbids Alt and never runs while the rebound key is held.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/toolOffhand.ts, packages/routing/src/interactions/actions/activeToolContext.tsx
- size: design
- cause: held modifier derived from the authored trigger instead of the matched trigger
- confidence: sure

## The development conflict check can throw on valid binding parameters
- where: packages/routing/src/contributions/useContributions.ts:179 (useRouteConflictReport)
- scenario: Supply a binding to a dynamic action with an opaque runtime object as a parameter, such as an object holding a self-reference, or a bigint identifier. Binding parameters can carry these values, but the development effect attempts to stringify the full binding and throws before it can report conflicts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: arbitrary invocation params included in a JSON cache signature
- confidence: sure

## A condition on the menu's root group never takes effect
- where: packages/routing/src/menus/resolveMenu.ts:310 (resolveSchemaMenu)
- scenario: Declare a menu schema with root showIf reading a false feature toggle that MenuSources.values exposes. Resolving that menu still shows its rows because the walk starts at the root's children with unconditional status. Putting the same condition on a nested group hides its rows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root schema status skipped when entering the group walk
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

<!-- done: 13 findings, files read: 35 -->
