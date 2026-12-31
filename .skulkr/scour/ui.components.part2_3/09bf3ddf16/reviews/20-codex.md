## Hyphenated labels can sort their positive numbers as negatives
- where: packages/ui/src/components/DataGrid/rowSort.ts:48 (textKey)
- scenario: Sort an ID column containing `item-2` and `item-10` ascending. The hyphen separator is stripped from the common prefix and applied as a minus sign, so item 10 comes before item 2.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ambiguous hyphen treated unconditionally as a numeric sign
- confidence: sure

## Auto columns ignore the width of fixed-size text value elements
- where: packages/ui/src/components/DetailList/DetailList.module.css:119 (data-measuring text values)
- scenario: Put two short-label rows with 180px-wide inline controls in a 360px auto list. Inline-size containment makes the measured contribution of both text cells zero. Two-up is selected even though the controls cannot fit in the resulting value tracks, so they can overflow into the next pair or outside the list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/useTwoUp.ts
- size: function
- cause: containment erases the entire text cell's intrinsic floor
- confidence: sure

## Changes to an inherited label rail can leave auto columns in the wrong mode
- where: packages/ui/src/components/DetailList/useTwoUp.ts:44 (useTwoUp)
- scenario: Render plain-string rows in a fixed-width auto list and change an ancestor's inline style to widen `--wzl-params-label-width` after mount. The list can now be too narrow for two pairs but remains two-up because the mutation is outside the observed subtree, the list's outer box is unchanged, and the plain-string cells have no observed child element.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: intrinsic sizing inputs can change outside the observed elements
- confidence: sure

## Compact formatted quantities sort by their mantissas
- where: packages/ui/src/components/DataGrid/rowSort.ts:40 (textKey)
- scenario: Sort an ascending text column containing `950` and `1.2k` from the quantity formatter. The regex hands only `1.2` to the parser and compares it before the suffix, so 1,200 appears before 950 even though the quantity parser can read the magnitude suffix.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the number match ends at the last decimal digit
- confidence: sure

## The DetailList story advertises a shortcut that does not invoke the action
- where: packages/ui/src/components/DetailList/DetailList.stories.tsx:48 (rows)
- scenario: Read the story's descriptor for `select.collapseDeferred` and try Cmd+Shift+G. The action is routed from a click on a node in `usePickerSelectTool`, so the displayed chord does not invoke it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: illustrative key sequence is attached to a real click action
- confidence: sure

## Contained dialogs make unmarked child popovers inert
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:70 (ContainedModal)
- scenario: Put a React Aria Components DialogTrigger with a plain React Aria Popover and a button inside a contained Dialog. The inherited portal provider mounts the popover as a sibling under the contained root. Opening it makes that sibling inert because only the dialog's overlay is kept and the React Aria popover lacks Weasel's overlay mark. Its button cannot be used.
- evidence: read
- severity: medium
- fix: packages/react/src/inertOutside.ts
- size: design
- cause: inert exemption depends on the portal carrying a Weasel-specific attribute
- confidence: sure

## Escape dismissal couples dialogs in independently contained roots
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:60 (ContainedModal)
- scenario: Open dialogs in two sibling contained preview roots, then click a control inside the first dialog and press Escape. It can receive focus because the second dialog leaves the first root live, but React Aria's shared useOverlay stack only allows its last overlay to close. Escape in the first dialog is ineffective until the second dialog closes.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: document-wide dismissal stack used with root-scoped modality
- confidence: likely

## The dialog's left offset positions it from the right in RTL
- where: packages/ui/src/components/Dialog/Dialog.module.css:37 (.overlay > .modal)
- scenario: Set the documented `--wzl-dialog-left: 10%` on a narrow dialog in a right-to-left interface. The hook pins it 10% from the right edge because it is applied to inline-start, although the hook is documented as positioning the left edge.
- evidence: read
- severity: low
- fix:
- size: line
- cause: physical placement hook is applied to a logical inset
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
