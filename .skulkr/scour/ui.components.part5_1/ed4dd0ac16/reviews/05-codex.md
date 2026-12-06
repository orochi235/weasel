## An open add menu can overwrite a newer list or bypass its current limits
- where: packages/ui/src/components/ListEditor/AddEntry.tsx:37 (AddEntry)
- scenario: Open the add menu for a list with one entry and maxItems=2, then let a host update add a second entry while the menu remains open. Choosing a kind runs the callback captured when the menu opened, passes the old length check, and publishes the original entry plus the chosen kind, discarding the host's added entry. Changing the editor to read-only while the menu is open also leaves that old callback able to write.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ListEditor/ListEditor.tsx
- size: function
- cause: menu entries retain the opening render's add handler
- confidence: sure

## An in-flight reorder still commits after the list becomes read-only
- where: packages/ui/src/components/ListEditor/listEntries.ts:50 (useEntryMoves)
- scenario: Start dragging an entry, switch the editor to read-only, then release over another row. The existing pointer session still calls onReorder and writes the move even though new presses and keyboard moves are disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drop callback ignores current enabled state
- confidence: sure

## Removing an entry can leave keyboard focus on the document body
- where: packages/ui/src/components/ListEditor/listEntries.ts:21 (useListFocus)
- scenario: With two text entries, disable typing on the first through entryDisabled, then keyboard-activate Remove on the second. The focus request targets the surviving first input, but native disabled inputs cannot take focus and the fallback to a button is skipped.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: focus fallback checks input presence alone
- confidence: sure

## Nested reorderable lists both move on one keyboard shortcut
- where: packages/ui/src/components/ListEditor/listEntries.ts:56 (useEntryMoves)
- scenario: Render a reorderable ListEditor inside a row of another reorderable ListEditor. Press Alt+Down in the inner list with room to move in both. The inner row prevents the default but the ancestor row ignores defaultPrevented and also writes a reorder.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ancestor reorder ignores a handled keyboard event
- confidence: sure

## A pending text draft can overwrite a different entry after an external insertion
- where: packages/ui/src/components/ListEditor/entryDraft.ts:12 (useEntryDraft)
- scenario: With idle settling off, edit B at index 1 in [A, B], then let another control prepend X through the controlled value. The draft still shows at index 1 and blur writes it over A, yielding [X, edited B, B]. A draft should stay with its target or be discarded when that target can no longer be tracked.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ListEditor/ListEditor.tsx
- size: design
- cause: pending draft belongs to a positional index across structural changes
- confidence: sure

## The curved scrubber can increase in the opposite direction from the Jog's reading order
- where: packages/ui/src/components/Jog/JogAlong.tsx:83 (scrubStretch)
- scenario: Place Jog on a counterclockwise top arc running from upper right toward upper left. trackRun reverses the row so Previous, Play and Next read left to right. The scrubber instead gets a slice in the original arc direction because the endpoints are sorted. The slider puts its minimum at the slice's own start, on the right, so scrubbing rightward seeks earlier steps.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sorting slice endpoints discards the row direction
- confidence: sure

## A long caption can collapse a curved scrubber to a point
- where: packages/ui/src/components/Jog/JogAlong.tsx:75 (scrubStretch)
- scenario: Put a seekable Jog with a long caption on a short arc. The centered overflowing row can place the entire nominal 80px scrubber before the start of the arc. Both ends clamp to fraction 0, yielding a zero-length slice. The slider then has no usable track for pointer seeking despite the declared 80px minimum. With a nonzero-radius arc, the degenerate slice also lands at the arc center instead of its end.
- evidence: read
- severity: medium
- fix: packages/geom/src/track/slice.ts
- size: design
- cause: clamping both endpoints of a centered overflowing item
- confidence: sure

## Long action names can make the keymap hint overflow a narrow canvas
- where: packages/ui/src/components/KeymapHint/KeymapHint.module.css:40 (.label)
- scenario: Dock the hint inside a 320px canvas and show a binding with a label such as “Export the selected layers as separate images.” The unbreakable label plus shortcut column forces the grid past the available width, where a clipped canvas hides part of the instruction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: action labels cannot wrap
- confidence: likely

## Live readout width grows repeatedly under a scaled ancestor
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:73 (LiveQuantity)
- scenario: Render a one-second ticker inside a panel transformed with scale(1.25). A readout 80 CSS px wide measures 100 px in the transformed viewport. The component sets 100 CSS px as its minimum, then measures 125 on the next tick and repeats, eventually overflowing the panel even while the formatted string stays the same width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: transformed viewport width reused as a layout width
- confidence: sure

## Live quantity stories start counting before the user opens them
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.stories.tsx:12 (module-level reading anchor)
- scenario: Load the stories module and open Countdown more than a minute later, or revisit it after a minute. Once the overdue wake runs, it jumps from the initial minute to a negative duration because its reading was anchored at module load. The elapsed and relative examples likewise skip the transitions their descriptions ask viewers to watch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: story readings share a module-load timestamp
- confidence: sure

## The current-value menu story crashes when selecting a custom item
- where: packages/ui/src/components/MenuButton/MenuButton.stories.tsx:44 (ReadsItsValue)
- scenario: Render the story with items overridden to include { value: 'piano', label: 'Piano' } and select that option. The menu renders the supplied item and stores its value, then the trigger looks it up in the hard-coded instrument list and throws while accessing label.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the menu and trigger resolve values from different item lists
- confidence: sure

## A list update during a drag can make the drop move the wrong entry
- where: packages/ui/src/components/ListEditor/listEntries.ts:45 (useEntryMoves)
- scenario: Start dragging B in [A, B, C, D], then let a host update prepend X while the pointer is held. Release after D. The drag still carries id "1", which now points to A, so it reorders A and leaves B where it was. It should move B or cancel a drag whose source can no longer be tracked.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ListEditor/ListEditor.tsx
- size: design
- cause: dragged ids encode mutable indices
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

<!-- done: 11 findings, files read: 25 -->
