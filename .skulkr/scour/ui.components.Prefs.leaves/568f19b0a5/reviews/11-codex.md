## A drop lookup can escape its supplied root
- where: packages/ui/src/components/Prefs/dropTarget.ts:221 (prefDropTargetAt)
- scenario: Pass a root element inside a prefs form and point near a row outside that root → a hit inside the root selects the ancestor form and can return the outside row, although the lookup is bounded by root.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded ancestor lookup
- confidence: sure

## Disabling drop motion leaves the previous layout in its history
- where: packages/ui/src/components/Prefs/dropMotion.ts:56 (useDropMotion)
- scenario: Render a form with drop motion enabled, remove the optional drop prop, change its row layout, then restore the prop with the same schema, page and dimensions → the first re-enabled render animates from coordinates recorded before motion was disabled.
- evidence: read
- severity: low
- fix:
- size: line
- cause: retained layout snapshot
- confidence: sure

## A path-specific renderer for a string-list entry never runs
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:93 (renderLeaf)
- scenario: Give a form a normal string list at labels and a renderer for labels.0 → the entire list uses the plain text fast path, so the first entry uses the default editor instead of its path override.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/ListLeaf.tsx
- size: function
- cause: text fast path checks only the kind override
- confidence: sure

## Valid entry renderer paths produce a warning that they draw nothing
- where: packages/ui/src/components/Prefs/unmatchedRenderers.ts:22 (pathsAndKinds)
- scenario: Supply a renderer for filters.0.amount where filters is a list of objects with an amount field → renderNestedLeaf matches and draws it, but the diagnostic recognizes only filters.amount and warns that the renderer draws nothing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: schema walk omits the entry path segment
- confidence: sure

## An item-disabled map still allows entry keys and membership to change
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:105 (renderLeaf)
- scenario: Keep a map enabled while its item enableIf is false for all entries → the value controls are disabled, but the user can change keys, add entries and remove the disabled entries. A plain string list with the same item-level condition disables its editor.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/MapEditor.tsx
- size: function
- cause: editor permissions only read the container condition
- confidence: sure

## Interrupted selection presses retain document listeners
- where: packages/ui/src/components/Prefs/selection.ts:177 (useSelectedRow)
- scenario: Press a prefs row, then lose the pointer sequence without a document pointerup or pointercancel, such as releasing after switching windows → the listeners retain the release closure even if the form unmounts, and a mounted form can continue suppressing focus picks for the old row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: press listeners have no lifecycle cleanup
- confidence: sure

## The logarithmic scale cache grows with caller-supplied warning labels
- where: packages/ui/src/components/Prefs/prefNumberScale.ts:6 (guardedLog)
- scenario: Use the exported helper for dynamically created sliders, passing each slider's name as the warning label → each distinct label retains a factory and warning state at module scope after the slider is gone, even in production and with valid domains.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module-level string cache
- confidence: sure

## A fragment that only contains pages creates a blank default General page
- where: packages/ui/src/components/Prefs/schema.ts:126 (prefRailItems)
- scenario: Make the only root child a fragment containing a page with ordinary settings → the rail includes General ahead of the real page and defaults to General, whose pane has no settings because the nested page is removed from its content.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/RailLayout.tsx
- size: function
- cause: loose-page eligibility counts structural fragments as content
- confidence: sure

## Numeric list and map entries ignore value-dependent bounds
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:48 (entryContext)
- scenario: Set a numeric map or list item's maxAt to read a cap of 10 from another setting, then enter 20 into an entry → the entry passes its raw schema to the number control, so the value can exceed 10. The same schema used for an ordinary row or an object field resolves maxAt.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: entry schema bypasses dynamic-bound resolution
- confidence: sure

## An explicit mixed object field displays a unanimous encoded option
- where: packages/ui/src/components/Prefs/objectFieldContext.ts:60 (objectFieldContext)
- scenario: Give PrefsForm values containing one representative stroke object and mark only stroke.dash mixed → objectFieldContext correctly marks the child mixed but also supplies a one-element per-target reading. The encoding uses that reading and renders the representative dash style as unanimous instead of showing mixed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/leafField.ts, packages/ui/src/components/Prefs/prefField.tsx
- size: function
- cause: representative data is presented as per-target readings
- confidence: sure

## Relative edits to a sparse form number ignore its displayed default
- where: packages/ui/src/components/Prefs/prefField.tsx:110 (numberFieldProps)
- scenario: Render PrefsForm with values {} and an ordinary number leaf whose default is 10, then type +=2 and press Enter → the control shows 10 but its updater receives the missing raw value and leaves it missing, instead of committing 12.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: offset uses raw storage while the control uses the shown value
- confidence: sure

## Offsetting an object field creates a missing object on a selected node
- where: packages/ui/src/components/Prefs/objectFieldContext.ts:40 (objectFieldContext)
- scenario: Select one node with a stroke object and one with no stroke. If the stroke schema defaults to an object with width 1, type +=2 in Width → the absent target is given a stroke of width 3 even though the offset is specified to leave targets that hold no number alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: write base supplies a value for a relative read
- confidence: sure

## A nested font control uses the outer value instead of its own sibling
- where: packages/ui/src/components/Prefs/leafField.ts:28 (leafField)
- scenario: Give a form a map of font objects and an entry whose key is Body.Large → the weight field reads the family by passing fonts.Body.Large.fontFamily to the root source, which splits the map key at the dot. Its actual sibling family is already in ctx.siblings but the explicitly supplied undefined fontFamily prevents the fallback, so the picker does not list the family's weights.
- evidence: read
- severity: low
- fix:
- size: function
- cause: root path lookup overrides local sibling data
- confidence: sure

## A stored union tag that no longer exists leaves the picker blank
- where: packages/ui/src/components/Prefs/UnionPicker.tsx:23 (UnionPicker)
- scenario: A form loads stored camera preferences with an old tag and the current union schema defaults to perspective → the picker shows an unset choice and no fields, though the union schema specifies that unknown tags read as the union default.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: variant lookup has no default fallback
- confidence: sure

## An advancing scroll is mapped to the wrong frozen drop row under scale
- where: packages/ui/src/components/Prefs/dropTarget.ts:160 (hit)
- scenario: Put a scrollable prefs pane inside a transform that scales it to 0.5 and scroll 40 CSS pixels during a drag → its row rectangles move 20 client pixels but hit testing adds 40 to the client point, so the drop can land beside a different row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: client coordinates and layout scroll offsets are mixed
- confidence: sure

## Nested fragments can hide the entire selection mark
- where: packages/ui/src/components/Prefs/selection.css:6
- scenario: Select an outer fragment whose only child is another fragment with several visible rows → the selection paints the direct child, which has display: contents. The visible rows get no mark even though the outer fragment is selected.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/selection.ts
- size: line
- cause: selector stops at a boxless child
- confidence: sure

## Detaching the scrollbar watcher leaves its attribute behind
- where: packages/ui/src/components/Prefs/scrollbar.ts:18 (markScrollbar)
- scenario: Attach the watcher to an element with a classic scrollbar, then detach its ref while retaining the element → the observer disconnects but data-scrollbar remains, so any stylesheet using it continues to treat the scrollbar as taking space after the element changes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cleanup only disconnects the observer
- confidence: sure

## A readout union still lets the reader change its variant
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:122 (renderLeaf)
- scenario: Render a union with readout: true and two variants → its picker remains interactive and calls setValue with a replacement object when the reader selects the other variant. Readout is a property of any value leaf and promises that it cannot be edited.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/UnionPicker.tsx
- size: function
- cause: compound control bypasses readout policy
- confidence: sure

## Moving a selected field to another tab leaves it hidden
- where: packages/ui/src/components/Prefs/selection.ts:86 (useHeldTab)
- scenario: Move a selected object field from one tab section to another without changing its flat field path, keeping both tabs present → holder changes but lead does not, so the old tab stays open and the selected field is hidden.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tab synchronization only tracks the selected path
- confidence: sure

## Padding-only changes leave a stale sticky-heading scroll margin
- where: packages/ui/src/components/Prefs/stuckHeading.ts:13 (trackStuckHeading)
- scenario: Increase a sticky heading's vertical spacing token while its text and content-box dimensions stay the same → the content-box observer does not fire, so scrolling to a row keeps the old margin and the enlarged heading can cover it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: observed box differs from the measured box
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

<!-- done: 20 findings, files read: 39 -->
