## Mixed formatted and unformatted strings can create a sorting cycle
- where: packages/ui/src/components/DataGrid/rowSort.ts:41 (compareText)
- scenario: A version column containing "1.10", "1.9", and "1.9.0" compares "1.10" before "1.9" numerically, then "1.9" before "1.9.0" and "1.9.0" before "1.10" by numeric collation. Ascending sort can leave 1.9 before 1.10 depending on input order.
- evidence: read
- severity: medium
- size: function
- cause: pair-dependent comparator selection
- confidence: sure

## Localized decimal strings sort by their digits instead of their value
- where: packages/ui/src/components/DataGrid/rowSort.ts:28 (formattedNumber)
- scenario: An accessor returning German-formatted decimal strings gives "1,9" and "1,10". Neither matches the fraction or grouping syntax, so numeric collation compares 9 with 10 and puts 1.9 before 1.1 in ascending order.
- evidence: read
- severity: medium
- size: design
- cause: fixed punctuation rules for locale-formatted numbers
- confidence: sure

## Two-up sizing stops tracking the list after a title is added or removed
- where: packages/ui/src/components/DetailList/useTwoUp.ts:29 (useTwoUp)
- scenario: Render an auto-column list, then add a title and resize the panel. Adding the section replaces the dl, but the observer remains attached to the detached dl because the ref object and enabled flag stay the same. The new list never responds to subsequent panel resizes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/DetailList.tsx, packages/ui/src/components/DetailList/useTwoUp.ts
- size: function
- cause: effect keyed by ref identity instead of element identity
- confidence: sure

## The two-up fit test misses label changes at a fixed width and height
- where: packages/ui/src/components/DetailList/useTwoUp.ts:42 (useTwoUp)
- scenario: In a fixed-width auto-column list with several short labels, replace one with a longer single word while keeping the same row height. The word expands its label track, but the list's observed box stays the same. Two-up remains enabled even when two pairs no longer fit the advertised threshold.
- evidence: read
- severity: medium
- size: function
- cause: observing the outer box without observing changes in track sizes
- confidence: sure

## The two-up fit test ignores unbreakable figure content beyond the minimum width
- where: packages/ui/src/components/DetailList/useTwoUp.ts:16 (twoPairWidth)
- scenario: Put two long formatted measurements in the first row of a 360px auto-column figures list with short labels. The test budgets 8ch per value, although the figures CSS uses preformatted text and min-content tracks. It can enable two-up even when the two measurements and their labels overflow the list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/useTwoUp.ts, packages/ui/src/components/DetailList/DetailList.module.css
- size: function
- cause: measured floor differs from the grid's intrinsic minimum
- confidence: sure

## A later insertion before the modal can leave an underlying overlay interactive
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:93 (inertOutside)
- scenario: While a contained dialog is open, mount a marked overlay in a portal host before the dialog's branch under the same observed parent, where it would be made inert if it already existed. The mutation path exempts it based on its marker alone, so its focusable controls remain active under the modal.
- evidence: read
- severity: medium
- size: function
- cause: mutation path drops the sibling order check
- confidence: sure

## Contained modal Tab cycling overrides controls that already handled Tab
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:108 (CyclingBox)
- scenario: Use an editor input in a contained dialog that inserts indentation and calls preventDefault on Tab. The event bubbles, and the modal still moves focus to the next control after the editor has handled it.
- evidence: read
- severity: medium
- size: line
- cause: key handler ignores defaultPrevented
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
