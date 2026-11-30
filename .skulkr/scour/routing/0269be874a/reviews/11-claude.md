## A readout number row still carries a working `set`, where every other value row withholds writes from a readout
- where: packages/routing/src/menus/valueRows.ts:94 (numberRows)
- scenario: a `pref.number(..., { readout: true })` leaf drawn in a menu with `values` and `onChange` → the row is `disabled` but its `set` still calls `onChange(path, …)`; any renderer path that calls `set` (typed entry, scrub, a renderer that doesn't gate on `disabled`) writes a readout value. `colorRows`, `stringRows`, `paintRows` and `booleanRows` all drop the write on `readout`; numbers answer the same question the other way.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/valueRows.ts
- size: line
- cause: readout not checked before attaching `set`
- confidence: likely

## `mergeMenuDefs` takes a later def's `when` when the first has none, against its own doc
- where: packages/routing/src/menus/pickMenu.ts:42 (mergeMenuDefs)
- scenario: chrome declares menu `edit` with no `when` (opened only by id); the active tool declares more rows under id `edit` with `when: { bodyTarget: 'node' }` → the merged menu gains the tool's `when`, so a right-click on a node opens the whole chrome menu. The doc says "The first def of an id supplies … the def's `when`", which would leave it id-only.
- evidence: read
- severity: low
- fix: packages/routing/src/menus/pickMenu.ts
- size: line
- cause: doc and code answer "whose `when`" differently
- confidence: sure

## `describeRule` renders an `{ in: [...] }` list with `+`, the AND joiner, though `in` means any-of
- where: packages/routing/src/eligibility/rule.ts:132 (describeValue)
- scenario: `{ capability: { in: ['edits-page', 'edits-anchors'] } }` → `capability:in(edits-page+edits-anchors)`, the same `+` that `{ capability: ['edits-page','edits-anchors'] }` (which requires both) renders as `capability:edits-page+edits-anchors`. An inspector reader is told an OR rule needs both tags; `mode: { in: [...] }` gets the same.
- evidence: read
- severity: low
- fix: packages/routing/src/eligibility/rule.ts
- size: line
- cause: array joiner not chosen by the enclosing operator
- confidence: sure

## `weasel.debug` set to `0` or `false` turns tracing on
- where: packages/routing/src/dlog.ts:47 (read)
- scenario: `localStorage.setItem('weasel.debug', 'false')` (or `'0'`) to switch it off → `set = {'false'}`, so `isDebugEnabled()` with no namespace (the legacy global check) returns true, and the key also shadows `weaseldraw.debug`. Only the empty string reads as off.
- evidence: read
- severity: low
- fix: packages/routing/src/dlog.ts
- size: line
- cause: no falsy spellings recognized
- confidence: sure

## A departing selection publisher empties the slot while another live publisher still has a different selection
- where: packages/routing/src/ambient/SelectionContext.tsx:128 (usePublishSelection cleanup)
- scenario: canvas A publishes `[a]`, canvas B publishes `[b]` (slot `[b]`); B unmounts → slot matches B's and no live holder has `[b]`, so it is set to `[]`. A, the only canvas left, still has `[a]` selected, but the palette/status bar read an empty selection until A's selection changes. `heldOf` records A's serialization but not its ids, so it cannot fall back to the remaining holder.
- evidence: read
- severity: low
- fix: packages/routing/src/ambient/SelectionContext.tsx
- size: function
- cause: held map keeps serializations, not republishable values
- confidence: likely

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

<!-- done: 5 findings, files read: 35 -->
