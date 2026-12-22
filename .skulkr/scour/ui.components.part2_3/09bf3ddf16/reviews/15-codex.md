## Mixed formatted strings can make the ascending comparator cyclic
- where: packages/ui/src/components/DataGrid/rowSort.ts:41 (compareText)
- scenario: In an English locale, compare the strings "-10", "-2", and "-3 kg". Numeric comparison places "-10" before "-2". The collator places "-2" before "-3 kg" and "-3 kg" before "-10". The same three rows can therefore sort differently depending on input order.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/rowSort.ts
- size: design
- cause: comparison rules switch based on both operands' affixes
- confidence: sure

## Decimal-comma values sort by their digit runs
- where: packages/ui/src/components/DataGrid/rowSort.ts:31 (formattedNumber)
- scenario: A French grid displays "1,5" and "1,25" from localized formatting. Both miss the formatted-number comparison, so the numeric collator compares 5 and 25 and places 1.5 before 1.25 in ascending order.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/rowSort.ts
- size: design
- cause: hard-coded separators conflict with the locale used for text
- confidence: sure

## Adding a heading leaves the replacement list unobserved
- where: packages/ui/src/components/DetailList/useTwoUp.ts:28 (useTwoUp)
- scenario: Render an auto-column list without a title, then supply a title after loading metadata. DetailList replaces the root dl with a section containing a new dl, but the layout effect retains its observer on the detached original. Resizing the new list can leave its column count stuck.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/DetailList.tsx
- size: function
- cause: effect depends on ref identity instead of the observed node
- confidence: sure

## Auto columns can keep stale measurements when rows change
- where: packages/ui/src/components/DetailList/useTwoUp.ts:42 (useTwoUp)
- scenario: An auto-column list in a parent that fixes its width and height renders two pairs per line. The user changes the display from text to figures, increasing the value floors beyond what fits. The list's observed box stays the same size, so the two-pair decision survives even though the new tracks need more room.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/DetailList.tsx
- size: function
- cause: only the list box is observed for an intrinsic-width decision
- confidence: sure

## Sorting a default boolean column throws
- where: packages/ui/src/components/DataGrid/rowSort.ts:13 (propertyOf)
- scenario: Pass rows with string ids and an ordinary boolean active field, then define a column with id "active" and no accessor. The rows and column typecheck, and the default renderer displays the booleans as strings. Clicking the header passes the booleans through the asserted CellValue type to formattedNumber, which calls trim and throws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked cast from a default property lookup to a sortable value
- confidence: sure

## Wide figure values can overflow after the list opts into two columns
- where: packages/ui/src/components/DetailList/useTwoUp.ts:14 (twoPairWidth)
- scenario: A 340px auto-column list has short labels and two long figure values that each fit on their own row. Their measured CSS min-width is only 8ch, so the hook can enable two columns even when the two actual min-content widths plus the labels and gaps exceed 340px. The figure tracks in DetailList.module.css then force overflow.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/DetailList.module.css
- size: function
- cause: explicit cell width floors substitute for the intrinsic track minima
- confidence: sure

## An overlay inserted below an open modal stays interactive
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:93 (inertOutside)
- scenario: In a contained viewport, a marked overlay sibling is inserted or moved before the open modal's overlay. The observer exempts it from inert, even though the initial scan would make the same sibling inert. It can retain focusable controls beneath the modal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mutation handling omits the initial scan's sibling-order rule
- confidence: sure

## The modal moves focus after a child handles and cancels Tab
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:109 (CyclingBox)
- scenario: An editor in a contained dialog handles Tab to indent and calls preventDefault. The event bubbles to CyclingBox, which still advances focus to the next control. The editor inserts indentation and loses focus on the same keypress.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Tab handler ignores defaultPrevented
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
