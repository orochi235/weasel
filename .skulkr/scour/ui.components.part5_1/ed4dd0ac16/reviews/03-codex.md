## The bottom-rim jog scrubber increases opposite to the row's reading order
- where: packages/ui/src/components/Jog/JogAlong.tsx:83 (scrubStretch)
- scenario: Put a Jog with onSeek on a clockwise bottom semicircle from 90° to 270°. Jog reverses the run to place its buttons in left-to-right order, but sorting the slice bounds loses that reversal. The LTR Slider puts its minimum at the slice's clockwise start, on the right, so dragging left increases the step.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slice loses reading direction
- confidence: sure

## Legend loses list semantics in Safari and VoiceOver
- where: packages/ui/src/components/Legend/Legend.tsx:25 (Legend)
- scenario: Read a standalone multi-entry Legend with Safari and VoiceOver. Its stylesheet sets list-style to none and its ul relies on implicit semantics, so Safari drops the list announcement and the reader loses the grouping and item count.
- evidence: read
- severity: low
- fix:
- size: line
- cause: list-style reset suppresses implicit role
- confidence: sure

## Keymap hint styling can strip the list structure from assistive technology
- where: packages/ui/src/components/KeymapHint/KeymapHint.module.css:23 (rows and row)
- scenario: Open a keymap with several bindings and navigate its status content in Safari with VoiceOver. The markerless ul and display: contents list items rely on implicit roles, so the bindings can be exposed as loose text instead of a structured list of shortcut and action pairs.
- evidence: read
- severity: low
- fix: packages/ui/src/components/KeymapHint/KeymapHint.tsx
- size: function
- cause: CSS suppresses implicit list semantics
- confidence: likely

## A reorder already under way can commit after the list becomes read-only
- where: packages/ui/src/components/ListEditor/listEntries.ts:50 (useEntryMoves)
- scenario: Start dragging the first of two entries, let the host switch the list to read-only before releasing, and drop it after the second entry. The handle blocks new presses and keyboard moves are gated, but the existing drag calls an ungated onReorder and still writes the new order.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drop callback ignores access flag
- confidence: sure

## A custom entry can write through the setter while the list is held
- where: packages/ui/src/components/ListEditor/ListEditor.tsx:125 (ListEditor)
- scenario: Render a custom entry as a native checkbox using the supplied setter and set the list readOnly. The checkbox does not consume the kit's hold context, and the setter still calls onChange when clicked. The editor promises read-only entries and already enforces that at its other mutation entry points.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: custom setter bypasses access check
- confidence: sure

## A pending text edit can commit after the editor becomes read-only
- where: packages/ui/src/components/ListEditor/ListEditor.tsx:100 (ListEditor)
- scenario: Type into an entry with idle settling enabled, then have the host mark the list read-only before the idle delay expires. The draft remains armed and its idle callback still calls onChange after access has changed. A later blur can likewise settle a pending draft while held.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ListEditor/entryDraft.ts
- size: function
- cause: draft commits ignore access changes
- confidence: sure

## An external list replacement can receive text drafted for the previous list
- where: packages/ui/src/components/ListEditor/entryDraft.ts:16 (useEntryDraft)
- scenario: With idle settling off, type into the first entry of a controlled list, then let its host replace the list in place, for example when switching records while the input stays focused. The old draft remains visible at index zero and blur writes it over the replacement record's first value. The draft should not overwrite an externally replaced entry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draft survives replacement of its committed value
- confidence: sure

## Removing a row can drop focus when the preceding input is disabled
- where: packages/ui/src/components/ListEditor/listEntries.ts:21 (useListFocus)
- scenario: In a two-row list with entryDisabled returning true at index zero, focus and activate the second row's Remove button. The button unmounts and the focus effect calls focus on the first row's disabled input. Focus falls out of the editor even though the first row's Remove button and Add are available.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus fallback only checks whether the input exists
- confidence: sure

## Deferred controlled updates can consume add focus before the row exists
- where: packages/ui/src/components/ListEditor/listEntries.ts:17 (useListFocus)
- scenario: Have onChange accept edits after an asynchronous save, then use Add on a string list. The focus effect runs against the old list and clears its request while there is no input at the new index. When the accepted row renders, it never receives focus.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ListEditor/ListEditor.tsx
- size: function
- cause: focus request consumed before the edit renders
- confidence: sure

## ListEditor rows lose list semantics in Safari and VoiceOver
- where: packages/ui/src/components/ListEditor/ListEditor.tsx:132 (ListEditor)
- scenario: Navigate a populated ListEditor with Safari and VoiceOver. Its markerless ul relies on implicit list semantics, so the user can reach the individual controls but loses the list grouping and item count.
- evidence: read
- severity: low
- fix:
- size: line
- cause: list-style reset suppresses implicit role
- confidence: sure

## The curved jog's minimum scrub length disappears on short arcs
- where: packages/ui/src/components/Jog/JogAlong.tsx:78 (scrubStretch)
- scenario: Put a multi-step Jog on a short arc with a long caption. If the run is 30 px and the caption is 260 px, centering the overflowing row puts the scrubber's entire nominal 80 px span before the arc. Both fractions clamp to the same endpoint, so the scrubber degenerates to a point and cannot seek along the arc despite the reserved minimum length.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overflow placement and scrub clipping disagree
- confidence: sure

## A live readout can grow on every render under a scaled parent
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:73 (LiveQuantity)
- scenario: Put the elapsed readout in a preview with transform: scale(1.25). A 40 px layout box measures 50 px on screen, which becomes its new layout minimum. The next tick measures 62.5 px and raises the minimum again. The readout grows beyond the preview even while its text keeps the same length.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transformed width used as layout minimum
- confidence: sure

## A wider live quantity pushes following inline content sideways
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.module.css:3 (live)
- scenario: Place the elapsed readout directly before an inline label in an LTR paragraph. When 59:59 changes to 1:00:00, the inline-block widens from its starting edge and pushes the label to the right. text-align: end only aligns text inside the box and does not keep the following label stationary as documented.
- evidence: read
- severity: low
- fix: packages/ui/src/components/LiveQuantity/LiveQuantity.tsx
- size: design
- cause: text alignment does not anchor the box
- confidence: sure

## Live stories start their clocks when the module loads
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.stories.tsx:12 (module initialization)
- scenario: Open the Ago story, navigate away for ten seconds, and reopen it. The readout briefly renders from its original 58-second reading, then catches up past one minute on its first wake. The advertised two-second transition no longer plays. Elapsed, Countdown, and Bytes reuse the same aging timestamp on every visit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: timestamp shared across story mounts
- confidence: sure

## ReadsItsValue throws when its item args contain a new value
- where: packages/ui/src/components/MenuButton/MenuButton.stories.tsx:44 (ReadsItsValue render)
- scenario: Render the story with items containing { value: 'triangle', label: 'Triangle wave' } and choose that row. The story stores triangle, then looks up its label in the hard-coded default items, where find returns undefined and reading label throws.
- evidence: read
- severity: low
- fix:
- size: function
- cause: menu and label lookup use different item arrays
- confidence: sure

## Framed menu button padding does not mirror in RTL
- where: packages/ui/src/components/MenuButton/MenuButton.module.css:6 (trigger)
- scenario: Put a framed MenuButton with an Arabic label in an RTL container. The label moves to the right and the caret to the left, but the larger left padding stays on the caret side. The label loses the larger leading inset that the same control gives its LTR label.
- evidence: read
- severity: low
- fix:
- size: line
- cause: physical shorthand for asymmetric inline padding
- confidence: sure

## Files read

packages/ui/src/components/Jog/JogAlong.module.css
packages/ui/src/components/Jog/JogAlong.tsx
packages/ui/src/components/Jog/index.ts
packages/ui/src/components/KeymapHint/KeymapHint.module.css
packages/ui/src/components/KeymapHint/KeymapHint.stories.tsx
packages/ui/src/components/KeymapHint/KeymapHint.tsx
packages/ui/src/components/KeymapHint/index.ts
packages/ui/src/components/Legend/Legend.module.css
packages/ui/src/components/Legend/Legend.stories.tsx
packages/ui/src/components/Legend/Legend.tsx
packages/ui/src/components/Legend/index.ts
packages/ui/src/components/ListEditor/AddEntry.tsx
packages/ui/src/components/ListEditor/ListEditor.module.css
packages/ui/src/components/ListEditor/ListEditor.stories.tsx
packages/ui/src/components/ListEditor/ListEditor.tsx
packages/ui/src/components/ListEditor/entryDraft.ts
packages/ui/src/components/ListEditor/index.ts
packages/ui/src/components/ListEditor/listEntries.ts
packages/ui/src/components/LiveQuantity/LiveQuantity.module.css
packages/ui/src/components/LiveQuantity/LiveQuantity.stories.tsx
packages/ui/src/components/LiveQuantity/LiveQuantity.tsx
packages/ui/src/components/LiveQuantity/index.ts
packages/ui/src/components/MenuButton/MenuButton.module.css
packages/ui/src/components/MenuButton/MenuButton.stories.module.css
packages/ui/src/components/MenuButton/MenuButton.stories.tsx

<!-- done: 16 findings, files read: 25 -->
