## Drop previews put placeholders after integer-named siblings
- where: packages/ui/src/components/Prefs/drop.ts:81 (withDrop)
- scenario: Preview a drop before a schema child keyed `"2"` in a group with children keyed `"1"` and `"2"`. The walk inserts the placeholder before `"2"` in its entry array, but the returned children object enumerates both integer keys ahead of the placeholder. The preview should show the placeholder between those rows.
- evidence: read
- severity: low
- fix:
- size: design
- cause: converting ordered entries back to object keys
- confidence: sure

## A path-specific renderer is skipped for a plain string list entry
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:93 (renderLeaf)
- scenario: Register a renderer for `names.0` and show a string list named `names` with one entry. The list takes the plain-text shortcut because the only renderer checked is `string`, so the renderer for `names.0` is never called. The entry should use its renderer just as it would if the item used a textarea.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/ListLeaf.tsx
- size: function
- cause: list shortcut checks only kind overrides
- confidence: sure

## Renderer validation warns that an active entry renderer draws nothing
- where: packages/ui/src/components/Prefs/unmatchedRenderers.ts:22 (pathsAndKinds)
- scenario: Register `points.0.x` for a list of objects. Rendering passes `points.0.x` to renderer lookup, so the override runs, but validation walks the list item at `points` and records only `points.x`. It logs a false typo warning on mount.
- evidence: read
- severity: low
- fix:
- size: function
- cause: validation omits the dynamic entry segment
- confidence: sure

## A form removed during a press leaves document listeners behind
- where: packages/ui/src/components/Prefs/selection.ts:172 (useSelectedRow)
- scenario: Press a row in a form that unmounts in its selection callback, then release outside the browser so no terminal pointer event reaches the document. Both capture listeners retain the unmounted hook until a later pointer release or cancel. Unmount should remove them immediately.
- evidence: read
- severity: low
- fix:
- size: function
- cause: document listeners have only event-driven cleanup
- confidence: sure

## The log scale cache retains every caller label indefinitely
- where: packages/ui/src/components/Prefs/prefNumberScale.ts:21 (guardedLog)
- scenario: A consumer passes a document-specific field label to the exported scale helper when mounting each imported document's sliders. Each distinct label is kept with a closure in the module map after the document closes, even if every domain was valid. Repeated imports accumulate entries for the lifetime of the app.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded cache keyed by caller input
- confidence: sure

## An unnamed panel loses the field designated for its heading
- where: packages/ui/src/components/Prefs/groupHeading.tsx:64 (groupHeading)
- scenario: Put a boolean with `heading: true` inside an `as: 'panel'` group whose name is empty. The heading helper removes the boolean from the body, but `PanePanel` only uses the returned heading control when the group has a name. The boolean should still have a control.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/PrefsPane.tsx
- size: function
- cause: field extracted for an omitted heading
- confidence: sure

## A section containing only a subpage keeps its parent from forwarding to that subpage
- where: packages/ui/src/components/Prefs/schema.ts:81 (prefPageHasOwn)
- scenario: Create a top-level page named Settings containing a section whose only child is an explicit page named Display. The rail lists Display under Settings, but opening Settings stops on a pane with no settings because the intermediate section is counted as page content even after Display is cut out. The rail should forward to Display.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: page-content check stops at ordinary sections
- confidence: sure

## Dynamic number bounds are skipped for direct list and map entries
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:48 (entryContext)
- scenario: In a form, give a numeric list item a maximum derived from a separate `limit` preference. The entry receives the raw item schema and the number control clamps using its static bounds. A top-level or object-field number with the same bound resolves it against the form values.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: entry schema bypasses dynamic bound resolution
- confidence: sure

## Editable map entries lose draft writes in scene selection panels
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:59 (entryContext)
- scenario: On a selection panel, drag the slider for a numeric map entry. The entry context discards the panel's draft writer and its setter replaces the map through the normal committed writer, so each live slider movement can add an undo step and cancel cannot restore the starting map through the draft cancellation hook.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/MapEditor.tsx, packages/ui/src/components/Prefs/ListLeaf.tsx
- size: design
- cause: collection entries only receive committed writers
- confidence: sure

## A live text policy cannot override an existing debounce to zero
- where: packages/ui/src/components/Prefs/commitPolicy.ts:72 (withCommitPolicy)
- scenario: Apply the exported policy to a live string field with `inputWaitMs: 300` and pass a text wait of zero. The truthiness test leaves the old delay in place, so typing still waits 300 ms despite the explicit zero.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zero treated as an omitted wait
- confidence: sure

## Sticky heading measurement misses changes confined to padding and border
- where: packages/ui/src/components/Prefs/stuckHeading.ts:13 (trackStuckHeading)
- scenario: Change the vertical padding of a sticky section heading through a theme while keeping its text size fixed. The observer watches the content box, so the stored border-box height may stay at the old value and rows can scroll partly behind the taller heading.
- evidence: read
- severity: low
- fix:
- size: line
- cause: observer watches a different box than the measured height
- confidence: sure

## A field marked for an object section's heading stays in the body
- where: packages/ui/src/components/Prefs/objectRows.tsx:72 (drawnChildren)
- scenario: Mark a boolean `heading: true` inside a named section of an object preference. The schema says a boolean can appear in its section's heading, but the object walker passes the full member list into the body and supplies the frame with no heading control.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/ObjectLeaf.tsx
- size: design
- cause: object section layout ignores heading fields
- confidence: sure

## Font-family previews ignore stored CSS weight strings
- where: packages/ui/src/components/Prefs/prefField.tsx:163 (fontFamilyProps)
- scenario: Edit the font family of text whose sibling weight is `"bold"` or `"700"`. The text renders at weight 700, and the weight picker also reads 700 via `numericWeight`, but the family picker receives no weight and previews the regular face.
- evidence: read
- severity: low
- fix:
- size: line
- cause: family preview accepts only numeric weights
- confidence: sure

## Files read

packages/ui/src/components/Prefs/UnionPicker.module.css
packages/ui/src/components/Prefs/UnionPicker.stories.tsx
packages/ui/src/components/Prefs/UnionPicker.tsx
packages/ui/src/components/Prefs/actionShortcutText.ts
packages/ui/src/components/Prefs/commitPolicy.ts
packages/ui/src/components/Prefs/compound.ts
packages/ui/src/components/Prefs/drop.ts
packages/ui/src/components/Prefs/dropMotion.ts
packages/ui/src/components/Prefs/dropTarget.ts
packages/ui/src/components/Prefs/entry.ts
packages/ui/src/components/Prefs/fragment.module.css
packages/ui/src/components/Prefs/frames.tsx
packages/ui/src/components/Prefs/groupHeading.tsx
packages/ui/src/components/Prefs/hidden.module.css
packages/ui/src/components/Prefs/hidden.tsx
packages/ui/src/components/Prefs/index.ts
packages/ui/src/components/Prefs/leafAtValues.ts
packages/ui/src/components/Prefs/leafField.ts
packages/ui/src/components/Prefs/objectFieldContext.ts
packages/ui/src/components/Prefs/objectRows.tsx
packages/ui/src/components/Prefs/offTitle.module.css
packages/ui/src/components/Prefs/offTitle.tsx
packages/ui/src/components/Prefs/prefField.tsx
packages/ui/src/components/Prefs/prefLeaf.story.tsx
packages/ui/src/components/Prefs/prefNumberScale.ts
packages/ui/src/components/Prefs/registeredActions.ts
packages/ui/src/components/Prefs/renderContext.ts
packages/ui/src/components/Prefs/renderLeaf.tsx
packages/ui/src/components/Prefs/reset.tsx
packages/ui/src/components/Prefs/schema.ts
packages/ui/src/components/Prefs/scrollbar.ts
packages/ui/src/components/Prefs/selection.css
packages/ui/src/components/Prefs/selection.ts
packages/ui/src/components/Prefs/splitRows.ts
packages/ui/src/components/Prefs/stuckHeading.ts
packages/ui/src/components/Prefs/surfaceControls.ts
packages/ui/src/components/Prefs/unmatchedRenderers.ts
packages/ui/src/components/Prefs/useLeafAction.tsx
packages/ui/src/components/Prefs/useParamsPolicy.ts

<!-- done: 13 findings, files read: 39 -->
