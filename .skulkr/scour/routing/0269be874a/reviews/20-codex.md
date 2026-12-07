## Unmount can restore the wrong canvas's selection
- where: packages/routing/src/ambient/SelectionContext.tsx:138 (usePublishSelection)
- scenario: Canvas A publishes x, B publishes y, and C publishes x in that order. When C unmounts, the slot remains x because A holds it, even though B is the latest remaining publisher and should regain the slot.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: content equality short-circuits the recency scan
- confidence: sure

## Reading the debug flag can throw when storage is blocked
- where: packages/routing/src/dlog.ts:41 (read)
- scenario: Mount an editor in a sandboxed iframe without same-origin storage access. Resolving the localStorage getter can throw SecurityError at the typeof check before the catch is installed, so a debug log call can break normal editor code instead of quietly disabling logging.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: storage getter accessed outside try
- confidence: sure

## Paste drops an explicitly present empty string
- where: packages/routing/src/ingestion/ingestItems.ts:159 (itemsFromClipboardData)
- scenario: An app copies an admitted custom MIME with an empty payload as a marker. The clipboard lists the format and getData returns an empty string, but the marker never reaches the paste binding. Dropping the same format preserves its empty payload.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: truthiness conflates an empty payload and a missing format
- confidence: sure

## A zoom threshold passes when the computed zoom is NaN
- where: packages/routing/src/eligibility/rule.ts:112 (evaluateSelector)
- scenario: A host reports a zoom ratio computed from a viewport whose measured width and reference width are both zero during initialization. A rule with zoomAtLeast: 2 passes at NaN, even though the host has no zoom that clears the threshold.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: inverse comparison accepts NaN
- confidence: sure

## Menu merging sends a colliding preference row to a different value path
- where: packages/routing/src/menus/pickMenu.ts:40 (mergeMenuDefs)
- scenario: An ambient menu and an active tool both contribute a boolean row named snap that reads and writes the same snap preference, with different labels. The second row is renamed snap~1 in the schema, so it reads undefined and writes snap~1 instead of updating snap.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/resolveMenu.ts
- size: design
- cause: one schema key doubles as render identity and storage path
- confidence: sure

## List and map entries bypass their own visibility and enable conditions
- where: packages/routing/src/menus/resolveMenu.ts:240 (drawIn)
- scenario: Give a list's item leaf showIf requiring a root preference that is currently false, or give a map's item leaf enableIf requiring an entry field. The list or map draws the item anyway and leaves it editable because drawIn sends it straight to leafRows. The same condition on a regular schema leaf is honored by groupRows.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: entry renderer skips status evaluation
- confidence: sure

## A menu action's compound settings can overwrite an earlier edit
- where: packages/routing/src/menus/resolveMenu.ts:112 (settingsOf)
- scenario: Open an action's settings submenu for an object with two numeric fields. While the menu stays open, edit the first field and then the second. Each write rebuilds the whole object from the state read when the menu opened, so the second edit restores the first field's old value. Compound rows already ask values for the latest object before each write.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: compound read-modify-write uses a captured settings snapshot
- confidence: likely

## Rebinding a held tool's modifier leaves its gestures listening for the original key
- where: packages/routing/src/contributions/assemble.ts:27 (scopeBindings)
- scenario: A host overrides the tool.offhand binding of an Alt-held hand tool to Shift. Shift engages the hand tool, but an ordinary hand drag still rejects Shift because scoping relaxes Alt from the declaration. The held tool should accept an otherwise unmodified drag while its rebound key is down.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/walk.ts, packages/routing/src/interactions/actions/toolOffhand.ts
- size: design
- cause: scoping uses the declared trigger after activation uses the override
- confidence: sure

## Route-conflict deduplication misses a change in binding parameter thunks
- where: packages/routing/src/contributions/useContributions.ts:179 (useRouteConflictReport)
- scenario: Two same-route bindings for one action initially share a params thunk, so the conflict checker treats them as equivalent. Rerender with a different thunk on the second binding that supplies different params. The serialized signature still substitutes the same token for both functions, so the newly competing outcomes go unreported.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: signature erases function identity used by conflict comparison
- confidence: sure

## A pointer publisher reusing its position object stops notifying subscribers
- where: packages/routing/src/ambient/PointerContext.tsx:52 (createPointerStore)
- scenario: A custom surface publishes a mutable position, updates its world.x in place on the next pointer move, and calls set again with that object. The store's previous position already points at the mutated value, so it suppresses the change and React readers keep their prior render.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: external store retains the caller's mutable snapshot
- confidence: sure

## Border-only size changes leave the measured element size stale
- where: packages/routing/src/viewport/useElementSize.ts:49 (elementSizeStore)
- scenario: An observed element with fixed content dimensions gains a thicker border through CSS, without a React commit. Its measured border box grows, but the default content-box observation does not call back, so the hook keeps reporting its original dimensions.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: observed box differs from measured box
- confidence: sure

## Collapsing an element with a zero scale returns NaN for its layout size
- where: packages/routing/src/viewport/clientToCanvas.ts:22 (layoutBoxOf)
- scenario: A 300-pixel-wide canvas is mounted in a panel whose opening animation begins at scaleX(0). The client width and computed scale are both zero, so layoutBoxOf reports NaN instead of the unchanged layout width. A useElementSize subscriber can then initialize the canvas with an invalid size and miss the subsequent transform-only expansion.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: divides a collapsed client dimension by zero
- confidence: sure

## A compound menu drops the condition that should leave only its switch editable
- where: packages/routing/src/menus/resolveMenu.ts:242 (drawIn)
- scenario: A group has enableIf reading options.enabled from an object field inside it. With enabled false, the status helper spares the object to let the user reach the switch. The menu then draws every other field in options enabled too, allowing edits the group condition should block.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/compoundRows.ts
- size: design
- cause: compound drawing reconstructs the owner without switch metadata
- confidence: sure

## An object menu can disable its own only way back on
- where: packages/routing/src/menus/resolveMenu.ts:265 (groupRows)
- scenario: An object leaf's enableIf reads its own enabled field. Once that field is false, the menu passes a single disabled flag to the object and every child receives it, including the toggle needed to re-enable the object. The prefs status model keeps such a switch usable.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/compoundRows.ts
- size: design
- cause: child rendering loses the compound leaf's enable condition and parent status
- confidence: sure

## Menu collision warnings retain every dynamic name indefinitely
- where: packages/routing/src/menus/resolveMenu.ts:149 (itemsNamed)
- scenario: A development editor generates actions and variants named for document objects. Each time a distinct dynamically named action and variant collide in a menu, their name remains in the module's Set after the schema and actions are released, accumulating through a long session.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: unbounded module-level warning deduplication
- confidence: sure

## A menu's root visibility and enabled conditions are ignored
- where: packages/routing/src/menus/resolveMenu.ts:310 (resolveSchemaMenu)
- scenario: A schema's root group has showIf requiring a preference that is currently false. The host still opens the menu because the resolver walks its children under an unconditional root status. A root enableIf likewise leaves its rows enabled.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: root schema is skipped when constructing the status owner
- confidence: sure

## A context menu can survive the removal of its matching definition
- where: packages/routing/src/menus/menuHost.ts:131 (hostOver)
- scenario: A tool's menu definition lets right-clicking a shape open a menu, and an ambient definition contributes rows to the same id but can only be opened explicitly by id. Remove the tool definition while the menu is open. A fresh right-click would no longer match, yet the old context menu remains open because redraw turns its hit-based request into an explicit id request.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: redraw discards the original hit-based selection rule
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
<!-- done: 17 findings, files read: 35 -->
