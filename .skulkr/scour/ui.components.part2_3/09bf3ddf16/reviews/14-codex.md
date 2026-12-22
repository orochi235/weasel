## Formatted-number sorting can create a comparison cycle
- where: packages/ui/src/components/DataGrid/rowSort.ts:32 (compareText)
- scenario: Sort text cells containing `-2`, `-10`, and `-5x` in an English locale. The numeric collator puts `-2` before `-5x` and `-5x` before `-10`, while the same-affix numeric comparison puts `-10` before `-2`. Ascending sort can therefore return different relative orders as rows arrive in different input orders.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: pair-dependent switch between incompatible orderings
- confidence: sure

## Adding or removing a title leaves auto columns observing the old list
- where: packages/ui/src/components/DetailList/useTwoUp.ts:45 (useTwoUp)
- scenario: Render a wide `columns="auto"` list, then supply a title and shrink its container below 20rem. Adding the section wrapper replaces the dl while the ref object and auto flag stay the same. The new list keeps its old two-up state or receives a measurement from the detached list, and subsequent resizing of the new list cannot update it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/DetailList.tsx
- size: function
- cause: observer lifecycle keyed to ref identity instead of observed element
- confidence: sure

## Auto columns ignore changes to label and value width at a fixed container size
- where: packages/ui/src/components/DetailList/useTwoUp.ts:42 (useTwoUp)
- scenario: In a fixed-width auto list, replace short labels with long translated labels or switch text values to figures. If the rows still occupy the same height, the observed dl keeps the same dimensions, so its two-up decision is never reconsidered even when the new tracks need more width than the list has.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/DetailList.tsx
- size: function
- cause: only the list box is observed
- confidence: sure

## Decimal-comma values sort by fractional digit groups instead of magnitude
- where: packages/ui/src/components/DataGrid/rowSort.ts:28 (formattedNumber)
- scenario: A French-localized grid displays and sorts the strings `1,9 €` and `1,12 €`. The parser rejects both, and the numeric collator compares 9 with 12, putting `1,9 €` first in ascending order even though 1.12 is smaller than 1.9.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: formatted number grammar assumes comma grouping and a decimal point
- confidence: sure

## Block figures can overflow a narrow detail list
- where: packages/ui/src/components/DetailList/DetailList.module.css:79 (.figures)
- scenario: Put a long formatted measurement such as `−123,456,789.123 kg` in a block figures list in a narrow sidebar. The single track can shrink to the sidebar width, but the value's anonymous flex item preserves the full unbroken line, so a right-aligned value can extend beyond the list and lose digits in a clipped sidebar.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preserved nonwrapping figure text has no overflow handling in block layout
- confidence: likely

## A lower overlay becomes interactive when reinserted during a contained modal
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:93 (inertOutside)
- scenario: An overlay preceding the modal is initially inert. Reinsert that overlay before the modal while updating the host's children. The observer releases the old claim when it sees removal and skips every overlay on insertion. The lower overlay and its focusable controls become live while the modal stays open.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mutation handling exempts overlays without checking sibling order
- confidence: sure

## Contained modal leaves newly added frame content active
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:93 (inertOutside)
- scenario: Use a same-origin iframe element as the portal root's host document, then insert a toolbar into that root while a dialog is open. The initial sibling scan can inert frame elements, but the observer rejects new frame elements because their Element constructor belongs to the iframe. The toolbar remains focusable inside the modal's own root.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mutation handling checks the ambient realm's Element constructor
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
<!-- done: 7 findings, files read: 10 -->
