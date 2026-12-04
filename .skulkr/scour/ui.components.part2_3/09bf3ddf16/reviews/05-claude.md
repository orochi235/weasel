## Text cells holding decimals or negative numbers sort in the wrong order
- where: packages/ui/src/components/DataGrid/rowSort.ts:16 (text collator / compareCells)
- scenario: a column whose accessor returns formatted strings such as `"1.5"`, `"1.25"`, `"$1.50"`, `"-5"` and `"-10"` is sorted ascending. `Intl.Collator({ numeric: true })` reads each digit run as a separate whole number, so after the equal `1.` prefix it compares 5 with 25 and puts `"1.5"` before `"1.25"`. It ignores the minus sign, so it puts `"-5"` before `"-10"`. Both orders are wrong for the values the strings stand for. Display-formatted numbers (prices, percentages, signed deltas) are an everyday input for a grid column.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/rowSort.ts
- size: function
- cause: the numeric collation reads digit runs, not numbers
- confidence: sure

## An empty-string cell sorts first, while a null cell always sorts last
- where: packages/ui/src/components/DataGrid/rowSort.ts:13 (unplaced)
- scenario: rows where a missing value is `''`, as with CSV or form-sourced data, beside rows where it is `null`. `unplaced` counts only nullish and NaN values as missing, so `''` reaches the collator and sorts ahead of all text in ascending order and behind it in descending. A `null` goes last in both directions. The grid gives two answers to "where does a missing value go", depending on how the row stores it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DataGrid/rowSort.ts
- size: line
- cause: `unplaced` doesn't treat an empty string as missing
- confidence: likely

## A graded row with no value still draws its grade dot, leaving color as the only signal
- where: packages/ui/src/components/DetailList/DetailList.tsx:103 (DetailRow)
- scenario: `<DetailRow label="Lock" grade="danger">{value}</DetailRow>` while `value` is `null`, which the docs invite ("a list whose values come and go"). The row shows a red dot beside the placeholder en dash. The `grade` doc says color is never the only signal and the value must say the same thing, but there is no value. So the dot claims a state that only color expresses, and assistive technology gets no hint of it (the dot is aria-hidden). The dot should be drawn only when there is a value.
- evidence: read
- severity: low
- size: line
- cause: the dot is gated on `grade` alone, not on `!empty`
- confidence: sure

## Files read
packages/ui/src/components/DataGrid/index.ts
packages/ui/src/components/DataGrid/rowSort.ts
packages/ui/src/components/DetailList/DetailList.module.css
packages/ui/src/components/DetailList/DetailList.stories.module.css
packages/ui/src/components/DetailList/DetailList.stories.tsx
packages/ui/src/components/DetailList/DetailList.tsx
packages/ui/src/components/DetailList/index.ts
packages/ui/src/components/Dialog/ContainedModal.tsx
packages/ui/src/components/Dialog/Dialog.module.css
packages/ui/src/components/Dialog/Dialog.stories.tsx
packages/ui/src/components/Dialog/Dialog.tsx
packages/ui/src/components/Dialog/index.ts
packages/ui/src/components/Disabled/Disabled.stories.tsx

<!-- done: 3 findings, files read: 13 -->
