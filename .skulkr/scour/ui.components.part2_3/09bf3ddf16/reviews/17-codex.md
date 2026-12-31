## Natural sorting reverses the numbers in hyphenated identifiers
- where: packages/ui/src/components/DataGrid/rowSort.ts:48 (textKey)
- scenario: Sort an English name column containing "item-2" and "item-10" ascending. The separator becomes a minus sign, so item-10 comes first. Hyphenated identifiers should preserve the separator and sort digit runs as 2 then 10.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: sign detection conflates identifier separators with numeric signs
- confidence: sure

## Compact numeric strings sort by their mantissa alone
- where: packages/ui/src/components/DataGrid/rowSort.ts:53 (textKey)
- scenario: An English grid accessor returns the quantity package's compact display strings "1.2K" and "950". Ascending sort shows 1.2K first because only "1.2" reaches parseNumber, even though the parser understands the complete value as 1200.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: digit-run extraction strips the magnitude suffix before parsing
- confidence: sure

## Auto layout ignores the intrinsic width of text controls
- where: packages/ui/src/components/DetailList/DetailList.module.css:119 (.list[data-measuring])
- scenario: A 360px auto list has two short labels and each text value contains a nonshrinking 200px image, such as a preview. The measurement suppresses both images' inline contributions and selects two-up. Each value's image overflows its track, while a single pair per line has room for it.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: measurement forces all text values' intrinsic inline size to zero
- confidence: sure

## An ancestor label rail change can leave auto columns in the old layout
- where: packages/ui/src/components/DetailList/useTwoUp.ts:36 (observeContent)
- scenario: Render a fixed-width auto list with four short plain-text rows and an inherited 5em label rail. Change the ancestor rail to 14em without changing the list box size. The rail now requires a one-pair layout, but the list still displays two pairs and can overflow. The observer watches the list box and elements inside its cells, and there are no such elements or mutations inside the list in this case.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: the observed boxes exclude label and value tracks
- confidence: sure

## Auto layout measures the wrong axis in vertical writing modes
- where: packages/ui/src/components/DetailList/useTwoUp.ts:23 (useTwoUp)
- scenario: Give a vertical Japanese list a 400px inline size and a 200px block size, with short labels and values. The grid's column tracks run down the inline axis, so there is room for two pairs. The hook compares the 200px physical width to the cutoff and keeps a single pair per line, both on mount and after observer delivery.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: physical width compared with logical grid track sizes
- confidence: sure

## The DetailList story shows a shortcut that cannot invoke its example action
- where: packages/ui/src/components/DetailList/DetailList.stories.tsx:48 (rows)
- scenario: The action record links to the real select.collapseDeferred source and displays Command+Shift+G as its shortcut. That action's declared route is a click on a node after a deferred press. A developer following the example and typing the displayed shortcut does not invoke it.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: sample shortcut does not match the action binding
- confidence: sure

## Inline dialogs discard the ID needed for fragment links
- where: packages/ui/src/components/Dialog/Dialog.tsx:120 (Dialog)
- scenario: Render an inline preview with id="preferences-preview" and link to it from a page index. The declared overlay DOM prop type accepts the ID and the modal paths forward it, but the inline path discards it and the link has no target.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: inline branch forwards only selected named props
- confidence: sure

## An inline dialog can exceed its host width by its borders
- where: packages/ui/src/components/Dialog/Dialog.module.css:271 (.inline)
- scenario: In a consumer page with default CSS box sizing, an inline dialog in a 300px host reaches its 100% max-width with a wide form. That cap applies to the content box and the default borders add 2px beyond the host, causing horizontal overflow in a tight scroll container.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: content-box cap excludes the modal border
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
packages/ui/src/components/Dialog/Dialog.stories.tsx
packages/ui/src/components/Dialog/Dialog.tsx
packages/ui/src/components/Dialog/index.ts

<!-- done: 8 findings, files read: 13 -->
