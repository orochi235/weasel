## A hyphen in a text identifier reverses natural numeric sorting
- where: packages/ui/src/components/DataGrid/rowSort.ts:48 (textKey)
- scenario: Sort a file-name column containing "report-2.pdf" and "report-10.pdf" ascending. Both prefixes become "report" and the keys become -2 and -10, putting report-10.pdf first. Natural digit-run order puts report-2.pdf first. The sign logic also needs to preserve actual negatives such as "-$2".
- evidence: read
- severity: medium
- fix:
- size: function
- cause: an identifier separator is treated as a numeric sign
- confidence: sure

## Compact quantity readouts sort by their mantissas
- where: packages/ui/src/components/DataGrid/rowSort.ts:41 (textKey)
- scenario: Use the repository's formatCompact to populate a read-only totals column with 900,000 and 1,000,000. The displayed "900K" and "1.00M" sort as 900 and 1, putting 1.00M first in ascending order. parseNumber supports both magnitude suffixes, but textKey takes them out before parsing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: magnitude suffix is split off as ordinary trailing text
- confidence: sure

## Two-up sizing ignores the width of nonwrapping text values
- where: packages/ui/src/components/DetailList/DetailList.module.css:119 (measurement styles)
- scenario: In a 360px auto-column list, give two short labels values rendered by 210px-wide controls or no-wrap chips. Both controls fit in a single pair per line. The measurement contains the text cells' inline sizes, so they contribute zero and the hook accepts two-up. The live value tracks then split the available space, and each control can spill into the next pair or past the list edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inline-size containment zeros the minimum contribution of text cells
- confidence: sure

## The DetailList story shows a shortcut that cannot run its example action
- where: packages/ui/src/components/DetailList/DetailList.stories.tsx:48 (rows)
- scenario: The Default story lists Command-Shift-G for select.collapseDeferred. The action's binding in usePickerSelectTool is a click on a node, completing a deferred selection on release. Pressing the story's key chord does not invoke that action.
- evidence: read
- severity: low
- fix:
- size: line
- cause: example metadata disagrees with the action binding
- confidence: sure

## Two-up sizing measures the wrong axis in vertical writing modes
- where: packages/ui/src/components/DetailList/useTwoUp.ts:23 (useTwoUp)
- scenario: In a vertical Japanese inspector, give the list 360px along its inline axis and 220px along its block axis, with short labels and values. CSS grid columns run along the 360px axis, but the hook compares clientWidth and contentRect.width against the 20rem threshold. At 16px per rem it keeps one pair per line despite the available inline space.
- evidence: read
- severity: low
- fix:
- size: function
- cause: physical width drives a logical grid column decision
- confidence: sure

## Changing an inherited label rail can leave the list in two-up mode after the pairs stop fitting
- where: packages/ui/src/components/DetailList/useTwoUp.ts:44 (useTwoUp)
- scenario: At a fixed 360px list width, change an ancestor's --wzl-params-label-width from 80px to 180px while the list has two short plain-text rows. The updated rails plus three gaps exceed the list's width, but the list's own content-box width and height can stay unchanged. The observer watches no boxes for raw label/value text and no mutations on the ancestor, so it keeps the previous two-up decision until an unrelated update is observed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inherited sizing changes can bypass all measurement triggers
- confidence: sure

## A nested contained dialog can inherit the outer dialog's open state as its trigger
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:89 (ContainedModal)
- scenario: Open a controlled contained preferences dialog whose body mounts a second Dialog for a confirmation, with an onOpenChange handler and no open, defaultOpen or DialogTrigger. The inner useOpenState sees the outer ContainedModal's state in OverlayTriggerStateContext, immediately renders the confirmation, and routes its close to the preferences dialog. The contained path needs to expose a close action to the outer RACDialog without making the outer modal's state the trigger for descendants.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Dialog/Dialog.tsx
- size: design
- cause: modal state is published through the descendant trigger context
- confidence: sure

## Escape dismissal is shared across independent contained viewports
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:60 (ContainedModal)
- scenario: Open contained Dialogs in two sibling playground boxes, then click a field in the first box. That box is still interactive, but pressing Escape there does not dismiss its dialog while the second dialog is open. React Aria's useOverlay gates dismissal on the globally topmost open overlay, even though each contained root is meant to have independent keyboard interaction.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: document-wide dismissal stack backs independently scoped modals
- confidence: likely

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
