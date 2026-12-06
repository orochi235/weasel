## Selection leaves document pointer listeners behind when the form unmounts mid-press
- where: packages/ui/src/components/Prefs/selection.ts:172 (useSelectedRow)
- scenario: Press a row that closes or replaces the form on selection, or leave the browser window before releasing. The document keeps both capture listeners until a later pointerup or pointercancel, even after unmount. Unmount should release both.
- evidence: read
- severity: low
- size: function
- cause: pointer listener lifetime tied only to release
- confidence: sure

## Log slider labels accumulate permanent scale factories
- where: packages/ui/src/components/Prefs/prefNumberScale.ts:6 (guardedLog)
- scenario: Call the exported prefNumberScale('log', label) for sliders whose labels contain generated document or field IDs. The module retains one label and closure per ID after the sliders are gone, even in production and for valid domains.
- evidence: read
- severity: low
- size: function
- cause: unbounded module-level cache keyed by caller strings
- confidence: sure

## Turning drop motion off preserves stale coordinates for the next drag
- where: packages/ui/src/components/Prefs/dropMotion.ts:56 (useDropMotion)
- scenario: Omit the drop prop after a drag, expand a row without changing the form's overall size, then supply the prop again on the same schema and page. Rows animate from coordinates captured before motion was disabled. Re-enabling motion should measure a fresh starting layout.
- evidence: read
- severity: low
- size: function
- cause: disabled effect keeps previous layout snapshot
- confidence: sure

## A root bar rejects drops on its empty space
- where: packages/ui/src/components/Prefs/dropTarget.ts:93 (measure)
- scenario: Drag onto the trailing blank area of an as: 'bar' form, or onto an empty root bar. BarRootLayout puts data-pref-into on the form root itself, which querySelectorAll omits. The hit returns null where the root bar calls for an into-root drop.
- evidence: read
- severity: medium
- size: function
- cause: hit measurement only enumerates descendants
- confidence: sure

## A path-specific string renderer is bypassed by the text-list shortcut
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:93 (renderLeaf)
- scenario: Register a renderer at tags.0 for a string list's first entry. With no renderer registered under string, ListLeaf takes its plain-text branch and never calls renderNestedLeaf for that entry. The same path renderer works for a textarea list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/ListLeaf.tsx
- size: function
- cause: list specialization only checks the kind-level renderer
- confidence: sure

## A stored scalar object's lifted fields disappear from the controls
- where: packages/ui/src/components/Prefs/objectFieldContext.ts:24 (objectFieldContext)
- scenario: Set a stroke whose fromScalar lifts '#ff0000ff' to a red paint object. Scalar repair may preserve the stored string, so asObject returns undefined and the paint control reads an absent field. Editing a different field does lift the same string and preserves the red paint, so the controls should show that same red paint before the edit.
- evidence: read
- severity: medium
- size: function
- cause: field reads skip the scalar lift used by writes
- confidence: sure

## Compound readout preferences remain editable
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:84 (renderLeaf)
- scenario: Mark an object, list, map, or union leaf readout: true. The specialized control renders with the ordinary writers, so the user can edit an object field, add a list or map entry, or switch a union variant despite the schema declaring it read-only.
- evidence: read
- severity: medium
- size: design
- cause: readout is applied only in the single-control conversion
- confidence: sure

## Nested fragments can consume a scroll request without scrolling
- where: packages/ui/src/components/Prefs/selection.ts:150 (useSelectedRow)
- scenario: Select an offscreen fragment whose first child is itself a fragment. The hook calls scrollIntoView on that display: contents child, which has no box, and clears the pending request. It should scroll to a descendant with a rendered box.
- evidence: read
- severity: low
- size: function
- cause: only one level of boxless wrappers is skipped
- confidence: sure

## Renderer diagnostics reject valid list and map entry paths
- where: packages/ui/src/components/Prefs/unmatchedRenderers.ts:22 (pathsAndKinds)
- scenario: Register a renderer for colors.accent in a map, or stops.0.color in a compound list. The nested renderer gets a context with that entry segment, but the diagnostic walks the item at the collection's own path and prints a false typo warning for a renderer that draws.
- evidence: read
- severity: low
- size: function
- cause: diagnostic omits the collection entry path segment
- confidence: sure

## Unmatched renderer keys accumulate for the life of the module
- where: packages/ui/src/components/Prefs/unmatchedRenderers.ts:29 (warnUnmatchedRenderers)
- scenario: In development, repeatedly change schemas or renderer paths keyed by generated field IDs. Each distinct unmatched key is retained after its form unmounts, so diagnostic state grows with every such key.
- evidence: read
- severity: low
- size: function
- cause: unbounded module-level warning deduplication
- confidence: sure

## Clearing a paint entry in a list or map brings back its default paint
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:69 (renderNestedLeaf)
- scenario: Give a list or map a paint item with a solid default and choose None on an entry. renderNestedLeaf opts into object-field paint behavior, so leafField converts null to undefined. The collection then reads that undefined as the item default and displays solid paint again. A collection entry should retain null as explicit None.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/leafField.ts
- size: function
- cause: collection entries use the selection object-field paint adapter
- confidence: sure

## Scrollbar cleanup leaves the element marked
- where: packages/ui/src/components/Prefs/scrollbar.ts:18 (markScrollbar)
- scenario: A pane with a classic scrollbar is detached from the watcher and its element is retained or reused. Disconnecting the observer leaves data-scrollbar on the element, so styles still suppress the overlay padding even if the element later uses an overlay scrollbar.
- evidence: read
- severity: low
- size: function
- cause: cleanup disconnects the observer without removing its attribute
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

<!-- done: 12 findings, files read: 39 -->
