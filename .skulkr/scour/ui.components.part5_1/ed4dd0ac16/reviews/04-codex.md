## Dot entries shift the legend's label column
- where: packages/ui/src/components/Legend/Legend.module.css:35 (dot swatch)
- scenario: Render AllMarks with the stock theme → the dot occupies 6 + 5 + 4 = 15 px today, but a host changing the spacing scale to 8 px for space-2 makes it occupy 19 px while every other swatch stays 15 px. Labels should share a column across marks.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: mixed fixed and theme-scaled swatch dimensions
- confidence: sure

## A hint's rows lose list-item semantics when flattened into the grid
- where: packages/ui/src/components/KeymapHint/KeymapHint.module.css:26 (row)
- scenario: Open a keymap in a browser that omits display: contents elements from its accessibility tree → the individual li elements lose their list-item semantics even though their text is still visible. The bindings should be exposed as list items.
- evidence: read
- severity: low
- fix: packages/ui/src/components/KeymapHint/KeymapHint.tsx
- size: function
- cause: display: contents on semantic list items
- confidence: likely

## An open Add menu can overwrite newer list contents
- where: packages/ui/src/components/ListEditor/ListEditor.tsx:192 (ListEditor)
- scenario: Open a multi-kind Add menu on [A], then let a parent update the controlled list to [A, B] or mark it read-only while the menu is open. MenuButton retains the actions from opening time. Choosing a kind calls the captured insert with [A] and the old access and item limit, overwriting B or editing the held list. The choice should use the current list and current constraints.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ListEditor/AddEntry.tsx
- size: function
- cause: snapshot menu actions capture list and access
- confidence: sure

## A reorder drag can commit after the editor becomes read-only
- where: packages/ui/src/components/ListEditor/listEntries.ts:50 (useEntryMoves)
- scenario: Begin dragging a row, then have a parent switch the editor to read-only before release. The list stays mounted, the drag hook still calls onReorder, and its callback writes the move despite enabled being false.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: drag completion bypasses enabled guard
- confidence: sure

## Disabled custom rows can still write through their setter
- where: packages/ui/src/components/ListEditor/ListEditor.tsx:125 (ListEditor)
- scenario: Supply renderEntry with a native input that calls set on change, then mark the ListEditor read-only. A native input does not consume the context and set still invokes onChange through entries.write. The editor's setter should enforce its own hold.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: custom row setter bypasses access check
- confidence: sure

## The live draft can be written to a replacement row at the same position
- where: packages/ui/src/components/ListEditor/entryDraft.ts:12 (useEntryDraft)
- scenario: With idle settling off, edit the second row, then have the parent remove the first row while focus stays in the reused second input. That position now holds the original third row, but it still displays the draft. Blur writes the draft over the third row. A draft should stay with the row it began on or be discarded when that target disappears.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ListEditor/ListEditor.tsx
- size: design
- cause: drafts are attached to a positional index
- confidence: sure

## Removal can leave focus on the document body when the surviving field is disabled
- where: packages/ui/src/components/ListEditor/listEntries.ts:21 (useListFocus)
- scenario: Render two strings, disable typing in the first via entryDisabled, tab to the second row's Remove button and activate it. Its button unmounts. The focus effect tries the first row's disabled native input and skips the fallback, although a surviving Remove button or Add button is available.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: input existence treated as focusability
- confidence: sure

## The bottom-rim scrubber increases in the opposite direction from the Jog row
- where: packages/ui/src/components/Jog/JogAlong.tsx:83 (scrubStretch)
- scenario: Use the clockwise bottom semicircle from 90° to 270°, as in the Jog bottom-rim example. trackRun reverses that arc so the buttons and readout proceed from left to right. Sorting the slice endpoints puts the original clockwise direction back into the slice, and the slider's rowRun reads its minimum from that slice's start on the right, nearest the readout. Scrubbing toward the readout should increase the step.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: sliced shape retains the original direction
- confidence: sure

## The scrubber's reserved minimum is lost on a short curved track
- where: packages/ui/src/components/Jog/JogAlong.tsx:77 (scrubStretch)
- scenario: Put a seekable Jog along a 40 px arc. Layout reserves 80 px for the scrubber, but scrubStretch clamps both endpoints to the arc, yielding at most 40 px and potentially a point if the preceding buttons place the whole stretch past the end. The visible seek lane should retain the minimum the layout promises or use a usable fallback.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: clamping the drawn slice after reserving its full length
- confidence: sure

## A delayed reading can move the displayed count backward despite the hold window
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:54 (LiveQuantity)
- scenario: A counter starting at 0 advances at 1/s and already displays 2 at host time 2000 ms. It receives a reading timestamped 1000 ms, with value 1 and rate 0.25/s. nextReading sees agreement at 1000 ms and adds no hold, but LiveQuantity draws the new line at 2000 ms, showing 1.25 in place of 2. With a 4000 ms maxHold, the new line would catch up to the visible value in 3000 ms and should hold until then.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: reconciliation and rendering use different timestamps
- confidence: sure

## A scaled or rotated ancestor corrupts the retained readout width
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:73 (LiveQuantity)
- scenario: Place a running readout under transform: scale(2). An 80 px layout width measures as 160 screen px and becomes a 160 CSS px minimum. The next text update measures 320 px and doubles the minimum again. The retained width should be measured and applied in the same untransformed coordinates.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: screen-space width fed back as layout width
- confidence: sure

## A growing inline quantity pushes following text to the right
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.module.css:3 (live)
- scenario: Render an elapsed LiveQuantity followed by an inline status label in an ordinary left-to-right line. When 59:59 grows to 1:00:00, the inline block's left edge stays in flow and the label moves right. The component and Elapsed story promise that content after the quantity stays put when a digit is gained.
- evidence: read
- severity: low
- fix: packages/ui/src/components/LiveQuantity/LiveQuantity.tsx, packages/ui/src/components/LiveQuantity/LiveQuantity.stories.tsx
- size: design
- cause: end-aligning text inside a growing box does not anchor the box itself
- confidence: sure

## Live stories start their clocks before the story opens
- where: packages/ui/src/components/LiveQuantity/LiveQuantity.stories.tsx:12 (module-level timestamp)
- scenario: Load the story module, view Paused for 30 seconds, then open Ago or Countdown. The new story reuses the module-load timestamp and catches up by those 30 seconds. Ago's two-second transition and Countdown's minute should start when the respective story mounts.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: shared module-level timestamp
- confidence: sure

## ReadsItsValue crashes when its items are changed through story args
- where: packages/ui/src/components/MenuButton/MenuButton.stories.tsx:44 (ReadsItsValue)
- scenario: Set items through story args to [{value: 'triangle', label: 'Triangle'}], then choose Triangle. The menu writes triangle into held and the title lookup searches the original INSTRUMENTS, so it reads label of undefined. The selected label should come from the items the menu actually shows.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: label lookup uses static options while menu uses args
- confidence: sure

## Framed menu trigger padding does not mirror in RTL
- where: packages/ui/src/components/MenuButton/MenuButton.module.css:6 (trigger)
- scenario: Render a framed MenuButton inside dir=rtl. Flex mirrors the label and caret, but the larger physical left inset stays on the caret side. The label should keep the start inset and the caret the end inset when direction changes.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: physical asymmetric padding around direction-aware children
- confidence: sure

## Pending typing can commit after the list becomes read-only
- where: packages/ui/src/components/ListEditor/ListEditor.tsx:100 (ListEditor)
- scenario: Type a character with idle settling enabled and have the parent switch to read-only before the idle delay expires. The native input stops taking new edits, but the already armed draft timer still writes through onChange while the list is held. Blur can also settle that draft while held.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ListEditor/entryDraft.ts
- size: function
- cause: draft commit path does not receive control access
- confidence: sure

## Alt+Down in a nested list reorders both lists
- where: packages/ui/src/components/ListEditor/listEntries.ts:57 (useEntryMoves)
- scenario: Use renderEntry to put a reorderable ListEditor inside the first row of another reorderable ListEditor. On the inner first row, press Alt+Down. The inner handler moves the row and prevents default, but the outer handler receives the same event and ignores defaultPrevented, also moving the outer row. Only the inner row should move.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: reorder handler ignores a consumed shortcut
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
<!-- done: 17 findings, files read: 25 -->
