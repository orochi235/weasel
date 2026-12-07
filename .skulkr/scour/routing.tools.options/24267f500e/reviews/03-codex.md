## Action updates cannot clear a numeric tool option
- where: packages/routing/src/tools/toolOptions.ts:209 (keepToolOptions)
- scenario: Store 12 for a clearable numeric option and apply an action parameter patch with that key explicitly set to `undefined` → `readHeld` returns `undefined`, and the patch leaves 12 stored. The explicit clear should write the unset value, while an omitted key should leave 12 in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit clear and rejected input share one sentinel
- confidence: sure

## Shared object options can lose fields during prefs repair
- where: packages/routing/src/tools/toolOptionPrefs.ts:71 (repairShape)
- scenario: Two tools share an object option with a string child `name`. One caps the child's length at 8 and the other caps it at 20 → schema comparison deletes the entry named `name` from both child maps, so the first tool's schema wins and a longer name from the second tool reads truncated in the store. The incompatible constraints should be rejected.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: presentation keys stripped from child maps
- confidence: sure

## Defaults for shared groups are silently ignored
- where: packages/routing/src/tools/toolOptionPrefs.ts:166 (toolOptionsPrefs)
- scenario: Supply a host default under the key of a declared shared group → the function returns the original group and silently discards the supplied value. It should apply the group's defaults or reject an unsupported group override.
- evidence: read
- severity: low
- fix:
- size: function
- cause: group override skipped without validation
- confidence: sure

## The prefs option adapter retains old snapshots for every owner it reads
- where: packages/routing/src/tools/toolOptionPrefs.ts:208 (prefsToolOptionValues)
- scenario: A long-lived host reads options for dynamically named tools across successive preference edits → the map retains each owner even after removal and can pin a distinct full `store.values()` tree per owner. Retiring owners should allow their entries and superseded full snapshots to be collected.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unbounded owner cache holding whole snapshots
- confidence: sure

## Nested options are editable in the bar but never reach action parameters
- where: packages/routing/src/tools/toolOptions.ts:162 (optionKeys)
- scenario: Declare a group `brush` containing a number `radius`. The options bar writes `brush.radius` and the generated prefs schema can hold it. The action parameter reader skips the group and returns no `brush.radius` value at all, so the edit does not change the action.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptionPrefs.ts, packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx
- size: design
- cause: option resolution only enumerates top-level leaves
- confidence: sure

## A tool's group can collide with a dotted tool ID depending on input order
- where: packages/routing/src/tools/toolOptionPrefs.ts:112 (placeToolGroup)
- scenario: Tool `ink` has an option group `brush` with `radius`, and tool `ink.brush` has an option `strength`. Passing the parent first merges the two groups into the same owner path. Passing the child first throws at the duplicate-child check. Both orders should handle the same declarations consistently.
- evidence: read
- severity: low
- fix:
- size: function
- cause: path traversal cannot distinguish a tool group from an option group
- confidence: sure

## Sharing an option store also shares Shift-wheel burst state across canvases
- where: packages/routing/src/tools/toolOptionSteps.ts:115 (wheelSizeAction)
- scenario: Two canvases reuse the same brush tool and host option store. Shift-wheel up by 10 px on A and then by 10 px on B within 150 ms → A steps immediately but B takes A's burst and does not step. B's first event should step immediately.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: burst identity is the option store instead of the input scope
- confidence: sure

## A later invocation that commits nothing can redirect an open panel's edits
- where: packages/routing/src/tools/tuneToolOptions.ts:49 (tuneToolOptions)
- scenario: Tool A commits an operation with options for action X and leaves its panel open. Temporarily engage tool B and invoke X in a state where it creates no history entry → form resolution changes the recorded reader to B but the panel is still A's. Adjusting A's operation now writes B's options or skips A's. Persistence should follow the operation the panel actually holds.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts, packages/routing/src/interactions/actions/tuning.ts
- size: design
- cause: a mutable per-action reader substitutes for an operation's captured owner
- confidence: sure

## Entering and leaving a mode in one batch leaves its default tool active
- where: packages/routing/src/tools/useModeDefaultTool.ts:36 (useModeDefaultTool)
- scenario: Start with Select. In the same event enter a mode defaulting to Anchors and immediately return to Normal → entry writes Anchors synchronously, but exit still sees Select in the last committed render and skips restoring it. Normal ends on Anchors.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/useTools.ts
- size: function
- cause: restore guard compares against a render snapshot
- confidence: sure

## Removing the mode registry leaves the mode's tool selected
- where: packages/routing/src/tools/useModeDefaultTool.ts:31 (useModeDefaultTool)
- scenario: Enter an edit mode that swaps Select for Anchors, then re-render the canvas without its optional modes registry → the effect returns without restoring Select and retains the old entry record. Removing the mode system should leave that mode and release its saved tool selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: registry removal bypasses the mode exit path
- confidence: likely

## Reordering the same tools leaves the public registry in the old order
- where: packages/routing/src/tools/useTools.ts:113 (sameRecord)
- scenario: A host builds the registry from an ordered tool list and moves Brush ahead of Eraser without recreating either tool. `useTools` reuses the old registry, so a palette iterating its values still shows Eraser first. Declaration order also remains stale for consumers that build activation bindings from it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: registry equality discards key order
- confidence: sure

## Mounting the same tool in both slots can erase its focus eligibility
- where: packages/routing/src/tools/useTools.ts:157 (slotSources)
- scenario: Put the same tool with `eligibility.focus: false` in the registry and ambient list. The registry copy has focus forced on, but the ambient copy restores the original false in the merged contribution. Selecting the tool makes `active` name it while `routed` is null and its bindings stay at ambient priority.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the ambient copy overwrites eligibility implied by registry membership
- confidence: sure

## A clearable shared enum can restore its old default when cleared
- where: packages/routing/src/tools/toolOptionPrefs.ts:48 (widened)
- scenario: List a tool with a non-clearable shared enum defaulting to `solid` before one sharing that enum with `clearable: true` and an undefined default. Clear the option in the second tool → the prefs store drops the value and reads the first schema's `solid` again. The shared schema should be able to represent the second tool's unset value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: enum widening unions choices but substitutes the first tool's clearability and default
- confidence: sure

## Widening a plain enum with an encoded enum can lose the encoded value
- where: packages/routing/src/tools/toolOptionPrefs.ts:48 (widened)
- scenario: A plain enum sharing `style` is listed before an encoded enum whose `dashed` choice stores the array `[4, 2]`. The merged prefs schema still has no encoding, so its repair replaces the array with the plain enum's default before the encoded tool reads it. The combined schema should preserve both representations or reject the incompatible declarations.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: widening merges enum labels without considering stored representations
- confidence: sure

## An unrelated last-operation edit can overwrite a newer option value
- where: packages/routing/src/tools/tuneToolOptions.ts:56 (tuneToolOptions)
- scenario: Commit an operation with size 12 and strength 0.5. Step size to 16 while the panel remains open, then edit only strength in that panel. The panel passes its whole captured form to `keep`, which treats the old size 12 as a new edit and writes it to the option store. Replay can still use the original size while persistence writes only the strength changed in the panel.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/lastOperation.ts, packages/routing/src/interactions/actions/tuning.ts
- size: design
- cause: the persistence hook receives the full replay form without the edit patch
- confidence: sure

## A recursive tool-set reference overflows when flattened
- where: packages/routing/src/tools/toolSet.ts:48 (toolIdsOf)
- scenario: An app assembles named sets from references and accidentally makes A include B and B include A. Resolving A for the palette recurses until a stack overflow. The expansion should detect the cycle and reject it with a diagnostic identifying the sets.
- evidence: read
- severity: low
- fix:
- size: function
- cause: traversal tracks emitted tool IDs but has no guard for repeated sets
- confidence: sure

## Declared shortcuts can list the same key twice
- where: packages/routing/src/tools/toolShortcuts.ts:37 (declaredToolShortcuts)
- scenario: Compose two alias lists for a tool and both contain `v`. The shortcut API with no actions provider returns two identical `v` entries, whereas the live registry projection deduplicates the same bindings. The same declarations should yield the same list before overrides.
- evidence: read
- severity: low
- fix:
- size: line
- cause: declaration fallback skips shortcut deduplication
- confidence: sure

## Files read
packages/routing/src/tools/toolOptionPrefs.ts
packages/routing/src/tools/toolOptionSteps.ts
packages/routing/src/tools/toolOptions.ts
packages/routing/src/tools/toolSet.ts
packages/routing/src/tools/toolShortcuts.ts
packages/routing/src/tools/toolsScope.tsx
packages/routing/src/tools/tuneToolOptions.ts
packages/routing/src/tools/types.ts
packages/routing/src/tools/useModeDefaultTool.ts
packages/routing/src/tools/useToolLifecycle.ts
packages/routing/src/tools/useToolOptionValues.ts
packages/routing/src/tools/useToolShortcuts.ts
packages/routing/src/tools/useTools.ts
<!-- done: 17 findings, files read: 13 -->
