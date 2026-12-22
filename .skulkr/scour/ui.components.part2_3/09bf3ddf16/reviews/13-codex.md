## Formatted negatives and free text can create a cyclic sort order
- where: packages/ui/src/components/DataGrid/rowSort.ts:42 (compareText)
- scenario: An ascending payments column contains `-$10`, `-$2`, and `-$3 pending`. Numeric comparison puts the first before the second, while the numeric collator puts the second before the third and the third before the first. The sort can return different orders for the same values depending on input order.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: pair-dependent switch between numeric and collation order
- confidence: sure

## Decimal-comma values sort by the integer digits after the comma
- where: packages/ui/src/components/DataGrid/rowSort.ts:30 (formattedNumber)
- scenario: In a German locale, a column whose accessor returns localized strings sorts `1,25 €` after `1,3 €` in ascending order. The parser only recognizes a decimal point, so the numeric collator compares the fractional digit runs as 25 and 3. The column should order 1.25 before 1.3.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: locale-independent number parser paired with locale-aware collation
- confidence: sure

## Adding a title leaves responsive measurement attached to the removed list
- where: packages/ui/src/components/DetailList/useTwoUp.ts:44 (useTwoUp)
- scenario: Mount an untitled auto-column list in a wide inspector, add a title after loading metadata, then narrow the inspector. Adding the section replaces the dl, but the ref object and the auto flag stay the same. The observer stays on the detached dl, and the new dl keeps a stale layout decision even as it resizes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/DetailList.tsx
- size: function
- cause: effect depends on ref identity instead of observed element
- confidence: sure

## A wider label can leave the list in two columns at the same box size
- where: packages/ui/src/components/DetailList/useTwoUp.ts:39 (useTwoUp)
- scenario: In a 400px list showing two pairs, change a short one-line label to a long unbreakable identifier whose track is 230px wide. Keep the row heights the same with short values. The list box has the same dimensions, so the observer never applies the new two-pair threshold, even though two label tracks at that width alone would need 460px.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: measurement invalidation only observes the list box
- confidence: sure

## Auto columns can engage when unwrapped figures cannot fit side by side
- where: packages/ui/src/components/DetailList/useTwoUp.ts:18 (twoPairWidth)
- scenario: A 360px figures list with two 80px label tracks shows two long, preformatted measurement values that each need 145px without wrapping. Both values fit on separate lines. The measured floor uses the declared 8ch minimum, so the hook can select two columns even though the CSS min-content tracks need at least 450px before gaps. The rows overflow instead of staying in one column.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/DetailList.module.css
- size: function
- cause: declared minimum substitutes for the grid track's intrinsic minimum
- confidence: sure

## A dynamically inserted overlay below the active modal stays interactive
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:93 (inertOutside)
- scenario: With a contained dialog open, a caller inserts a marked overlay before the dialog's portal element in the same root, for example when reattaching a pane's overlay host. The observer exempts every added marked overlay, so the lower overlay can receive keyboard focus. If that same overlay was already present at mount, the initial scan would make it inert.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: observer ignores the sibling ordering used by initial scan
- confidence: sure

## Contained dialog Tab cycling overrides a child's handled Tab
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:112 (CyclingBox)
- scenario: A text editor inside a contained dialog handles Tab for indentation and calls preventDefault. Its event bubbles to CyclingBox, which moves focus to the next tabbable control anyway. The editor should keep focus after consuming Tab.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: focus cycling ignores defaultPrevented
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
