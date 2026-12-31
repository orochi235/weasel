## Hyphenated identifiers sort their numeric suffixes backwards
- where: packages/ui/src/components/DataGrid/rowSort.ts:48 (textKey)
- scenario: Sort an inspector column containing the node IDs rect-2 and rect-12 in ascending order. The shared label becomes rect and the numbers become −2 and −12, placing rect-12 first. The hyphen in these IDs is a separator, so natural identifier order puts rect-2 first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: any trailing prefix hyphen is consumed as a numeric sign
- confidence: sure

## Long text value controls are excluded from the two-up fit calculation
- where: packages/ui/src/components/DetailList/DetailList.module.css:119 (measurement rule)
- scenario: Set columns="auto" on a list just wider than 20rem with short labels and a text value containing a wide, unbreakable button, such as the source-path button from the story. The measurement gives the text cell a zero intrinsic content width, so it can choose two-up even when that control fits a single pair but overflows a half-width pair. The documented fit test should account for the value's intrinsic floor.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/useTwoUp.ts
- size: function
- cause: inline-size containment erases the text cell's intrinsic contribution
- confidence: sure

## Two-up layout stays stale when the inherited label rail changes
- where: packages/ui/src/components/DetailList/useTwoUp.ts:38 (observeContent)
- scenario: On a fixed 360px-wide parent, render an auto list with short plain-text labels and values. Then change the parent's --wzl-params-label-width from 4em to 14em, using the shared rail customization shown in the story. The parent mutation is outside the observed subtree, the cells have no observed child elements, and the list's own dimensions can stay unchanged. Two-up remains enabled even when the two label rails alone exceed the available width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the observer skips the cells whose tracks change when an inherited rail changes
- confidence: sure

## Locale fallback treats a decimal point as a label in numbers without a leading zero
- where: packages/ui/src/components/DataGrid/rowSort.ts:43 (textKey)
- scenario: In a German-locale grid, sort the text values ".5" and "1" from an English-formatted import. The quantity parser accepts ".5" as 0.5 through its English fallback, but the grid only recognizes a leading comma and instead gives ".5" the prefix "." and numeric key 5. The two values are sorted by different prefixes instead of as 0.5 and 1.
- evidence: read
- severity: low
- fix:
- size: function
- cause: leading decimal detection ignores the parser's fallback format
- confidence: sure

## A conditional null title creates an empty dialog heading and label reference
- where: packages/ui/src/components/Dialog/Dialog.tsx:106 (Dialog)
- scenario: Render an inline dialog with title={showHeading ? 'Preferences' : null} and no close button. Turning showHeading off should remove the heading and its header, but leaves an empty heading, a padded header, and aria-labelledby pointing at the empty heading. The modal paths also render the empty header.
- evidence: read
- severity: low
- fix:
- size: line
- cause: optional ReactNode title presence is tested only against undefined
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

<!-- done: 5 findings, files read: 13 -->
