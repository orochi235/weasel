## Empty root bar has no drop target
- where: packages/ui/src/components/Prefs/dropTarget.ts:93 (measure)
- scenario: Drag a new field into a form whose root is an empty bar → the bar puts both data-pref-form and data-pref-into on its root element, but measure only visits descendants, so the point returns null instead of an into mark for the root.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: root excluded from drop box query
- confidence: sure

## String-list fast path bypasses renderers registered for entry paths
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:93 (renderLeaf)
- scenario: Give a string list at tags a custom renderer keyed by tags.0 without a string-kind renderer → the list uses its plain text fast path and never calls renderNestedLeaf, so the first entry gets the built-in text field.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/ListLeaf.tsx, packages/ui/src/components/Prefs/unmatchedRenderers.ts
- size: function
- cause: fast path checks only the kind renderer
- confidence: sure

## Valid list and map entry renderer paths produce false warnings
- where: packages/ui/src/components/Prefs/unmatchedRenderers.ts:22 (pathsAndKinds)
- scenario: Register a number renderer at thresholds.0 for a list of numbers → renderNestedLeaf looks up and uses thresholds.0, but the schema walk visits the item as thresholds, so the form warns that the renderer draws nothing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: schema walk skips the runtime entry segment
- confidence: sure

## A rejected selection request suppresses scrolling for the next external selection
- where: packages/ui/src/components/Prefs/selection.ts:136 (useSelectedRow)
- scenario: In a controlled form, reject a pointer pick without changing selected, then select an offscreen row from an external control → reported still holds the rejected pick, so the external selection never scrolls into view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending local pick survives without a selection change
- confidence: sure

## Unmounting during a press leaves document listeners attached
- where: packages/ui/src/components/Prefs/selection.ts:172 (useSelectedRow)
- scenario: Remove the form during a press, then release outside the browser before it delivers a pointerup or pointercancel to the document → the two capture listeners retain the removed form's hook state until some later pointer event reaches that document. Unmount should remove both listeners.
- evidence: read
- severity: low
- fix:
- size: function
- cause: document listener cleanup only runs on pointer release
- confidence: sure

## Number scale warning cache grows with caller labels
- where: packages/ui/src/components/Prefs/prefNumberScale.ts:6 (guardedLog)
- scenario: A host renders log sliders for successive documents using a document-specific label for each → every label and its factory remain in the module-level map after closing the document, even in production or for valid domains.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded strong cache keyed by caller strings
- confidence: sure

## Adding an offset materializes an absent object from its default
- where: packages/ui/src/components/Prefs/objectFieldContext.ts:39 (objectFieldContext)
- scenario: Select one node with stroke.width 3 and one with no stroke, with a schema whose stroke default has width 1. Type +=2 in the mixed width control → the absent stroke gets created with width 3, because the updater reads from the default base. An offset should move the first node to 5 and leave the second without a stroke.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: relative update reads the constructed write base
- confidence: sure

## Direct list and map number controls ignore dynamic bounds
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:48 (entryContext)
- scenario: A form has ceiling 20 and a numeric list item with maxAt reading ceiling. Type 30 into an entry → the entry receives the unresolved number schema and writes 30, whereas a top-level number or object field with the same bound clamps to 20.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: entry schema bypasses leafAtValues
- confidence: sure

## Readout compound preferences still accept edits
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:85 (renderLeaf)
- scenario: Set readout: true on a map of numbers or an object with text fields → the map's add and remove controls or the object's child inputs still write values, even though readout promises that the stored value is uneditable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: readout applied only to single-control props
- confidence: sure

## Numeric schema keys push drop placeholders away from the mark
- where: packages/ui/src/components/Prefs/drop.ts:81 (withDrop)
- scenario: Drag a new field before key "1" in a group with keys "1" and "2" → the entry array puts the placeholder first, but the rendered object's enumeration places both numeric keys before the nonnumeric placeholder. Even a home placeholder for key "1" moves after key "2".
- evidence: read
- severity: low
- fix:
- size: design
- cause: object enumeration sorts integer keys before placeholder keys
- confidence: sure

## Drop hit testing can escape a supplied subroot
- where: packages/ui/src/components/Prefs/dropTarget.ts:221 (prefDropTargetAt)
- scenario: Restrict a drop zone to one pane element inside a form. The pointer is inside that pane, over a gap within snap distance of a row outside the pane → the closest form's entire frame can supply an outside mark. The supplied root should bound the eligible targets.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only the pointer element is checked against the root
- confidence: likely

## Scrollbar tracking leaves its attribute on a detached target
- where: packages/ui/src/components/Prefs/scrollbar.ts:18 (markScrollbar)
- scenario: Stop the tracking callback while a classic scrollbar is showing, then reuse the same element after removing its overflow → it still has data-scrollbar and the corresponding padding rule until another caller explicitly remeasures it. Teardown should undo the marker it owns.
- evidence: read
- severity: low
- fix:
- size: function
- cause: teardown disconnects observer without clearing attribute
- confidence: sure

## An encoded object field can show a concrete value despite an explicit mixed marker
- where: packages/ui/src/components/Prefs/objectFieldContext.ts:59 (objectFieldContext)
- scenario: A controlled form gives one representative stroke object and marks stroke.dash mixed. The dash enum's encoding still receives one per-node sample in each and displays its option, because throughEncoding treats that single sample as agreement. The control should display Mixed when the form has supplied no per-target objects.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/prefField.tsx
- size: function
- cause: representative form sample exposed as per-target data
- confidence: sure

## A selected fragment containing only nested fragments has no visible mark
- where: packages/ui/src/components/Prefs/selection.css:7 (fragment selection selector)
- scenario: Select a fragment whose only child is another fragment containing a checkbox row → the selector marks the inner fragment, which has display: contents, so no visible box or row gets the highlight.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/selection.ts
- size: line
- cause: selection selector stops at a boxless child
- confidence: sure

## Sticky-heading measurement misses height changes made by padding
- where: packages/ui/src/components/Prefs/stuckHeading.ts:13 (trackStuckHeading)
- scenario: Change the theme or override CSS so a mounted sticky heading gains vertical padding while its text wraps the same way → the heading gets taller, but its default content-box observer does not report the change and scroll-to-row uses the old height.
- evidence: read
- severity: low
- fix:
- size: line
- cause: observing the content box while storing border-box size
- confidence: sure

## An unknown stored union variant leaves the picker blank
- where: packages/ui/src/components/Prefs/UnionPicker.tsx:23 (UnionPicker)
- scenario: Pass a controlled value with a retired tag such as type: 'legacy' to a union defaulting to perspective → the select shows unset and draws no fields. The union schema says an unknown tag reads as its default, so it should show perspective and its fields.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/renderLeaf.tsx
- size: function
- cause: picker resolves only the raw tag
- confidence: sure

## String field displays stored text beyond maxLength
- where: packages/ui/src/components/Prefs/prefField.tsx:247 (enabledFieldProps)
- scenario: Give a controlled string preference maxLength 3 and stored value 'ab😀' → the field displays all four UTF-16 code units. The DOM maxLength restricts user input, while the schema requires the read value to be shortened to 'ab' without splitting the surrogate pair.
- evidence: read
- severity: low
- fix:
- size: line
- cause: length limit passed only to input
- confidence: sure

## Drop targeting misses the gap between loose list rows
- where: packages/ui/src/components/Prefs/dropTarget.ts:186 (hit)
- scenario: Render a list-layout form with two loose root fields and point at the gap between them → neither row rectangle contains the point and the list wrapper has no group box, so the fallback checks only rail entries and returns null. The gap should belong to the nearest row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nearest-row lookup requires a containing group box
- confidence: sure

## Renderer warning deduplication retains every unmatched key
- where: packages/ui/src/components/Prefs/unmatchedRenderers.ts:29 (warnUnmatchedRenderers)
- scenario: In development, a dynamic form recreates its schema across documents and each deleted row leaves behind a renderer keyed by its unique ID → every warned path remains in the module-level set after the form unmounts.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded module-wide warning history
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
<!-- done: 19 findings, files read: 39 -->
