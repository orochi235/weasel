## Sorting formatted values can produce a comparison cycle
- where: packages/ui/src/components/DataGrid/rowSort.ts:41 (compareText)
- scenario: Sort string cells "-10", "-2", and "-3 kg" in an English locale. Numeric comparison puts "-10" before "-2", while the numeric collator puts "-2" before "-3 kg" and "-3 kg" before "-10". Ascending order depends on the input permutation because no order satisfies the comparator.
- evidence: read
- severity: medium
- size: design
- cause: comparison mode depends on both operands
- confidence: sure

## Auto columns retain an obsolete fit decision when labels change
- where: packages/ui/src/components/DetailList/useTwoUp.ts:37 (useTwoUp)
- scenario: Give an auto list a fixed width and two rows of short labels, then replace one label with a longer translated label that needs more than half the available width without changing the list's overall dimensions, for example with a single long word. The observer watches only the list box, so it can leave two rows on one line after they cease to fit.
- evidence: read
- severity: medium
- size: function
- cause: tracks can resize without resizing the observed box
- confidence: sure

## Adding or removing the heading leaves auto columns observing the old list
- where: packages/ui/src/components/DetailList/useTwoUp.ts:45 (useTwoUp)
- scenario: Render an auto list without a title, then supply a title without changing columns. DetailList replaces the root dl with a section containing a new dl. The ref object and enabled flag remain the same, so the observer stays attached to the detached list and resizing the new list no longer updates its column count.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/DetailList.tsx
- size: function
- cause: effect tracks ref identity instead of its element
- confidence: sure

## Auto columns ignore the width of an unwrappable figure
- where: packages/ui/src/components/DetailList/useTwoUp.ts:15 (twoPairWidth)
- scenario: An auto list has two figure rows, each with a short label and a long fixed-format measurement such as "12,345,678.901234 m²". The fit check counts only the figure cells' 8ch min-width even though their preserved text can need much more. It selects two pairs at widths where the min-content tracks overflow the list, even though one pair would fit.
- evidence: read
- severity: medium
- size: function
- cause: declared minimum substitutes for intrinsic content width
- confidence: likely

## The copy example can reject without feedback
- where: packages/ui/src/components/DetailList/DetailList.stories.tsx:31 (rows)
- scenario: Open the story in a preview iframe whose clipboard-write permission is denied, then press the source button. Its advertised copy action leaves the clipboard unchanged and the write rejection goes unhandled, with no indication that copying failed.
- evidence: read
- severity: low
- size: function
- cause: clipboard promise discarded without handling failure
- confidence: sure

## A late overlay inserted below the modal stays interactive
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:93 (inertOutside)
- scenario: Open a contained dialog, then mount another marked overlay before it in the same root, such as a lower dialog inserted into the portal stack. The initial scan would inert an overlay at that position, but the mutation callback exempts every marked insertion, leaving the lower overlay available to keyboard focus and assistive technology.
- evidence: read
- severity: medium
- size: function
- cause: mutation path ignores sibling order
- confidence: sure

## Contained dialogs override controls that already handled Tab
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:108 (CyclingBox)
- scenario: Place a keyboard-driven editor with an onKeyDown that inserts indentation and prevents the default Tab action in the contained dialog. Tab inserts the indentation and then advances focus as the event bubbles to the modal, interrupting editing.
- evidence: read
- severity: medium
- size: line
- cause: cycling ignores defaultPrevented
- confidence: sure

## The body can collapse out of reach in a shallow dialog
- where: packages/ui/src/components/Dialog/Dialog.module.css:319 (.body)
- scenario: Resize a contained dialog's viewport until its nonshrinking header and wrapped footer together exceed the available height. The body flex item shrinks to zero content height and retains its own overflow scroller. The outer dialog can scroll the header and footer into view, but scrolling it cannot expose the form inside the collapsed inner scrollport.
- evidence: read
- severity: medium
- size: design
- cause: independently scrolling body has no minimum visible content height
- confidence: sure

## Files read

packages/ui/src/components/DataGrid/index.ts
packages/ui/src/components/DataGrid/rowSort.ts
packages/ui/src/components/DetailList/DetailList.module.css
packages/ui/src/components/DetailList/DetailList.stories.module.css
packages/ui/src/components/DetailList/DetailList.stories.tsx
packages/ui/src/components/DetailList/DetailList.tsx
packages/ui/src/components/DetailList/index.ts
packages/ui/src/components/DetailList/useTwoUp.ts
packages/ui/src/components/Dialog/ContainedModal.tsx
packages/ui/src/components/Dialog/Dialog.module.css

<!-- done: 8 findings, files read: 10 -->
