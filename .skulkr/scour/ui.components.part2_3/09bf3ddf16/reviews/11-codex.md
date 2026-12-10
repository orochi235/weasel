## DataGrid's default accessor drops inherited row values
- where: packages/ui/src/components/DataGrid/rowSort.ts:10 (valueOf)
- scenario: A grid receives class instances with an own id and a score getter on the prototype. A score column without an accessor renders blank and leaves the rows in input order when sorted. The documented default property read would display and sort the getter's values.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DataGrid/DataGrid.tsx (if preserving own-property-only lookup as the contract)
- size: line
- cause: own-property lookup differs from the documented property read
- confidence: sure

## A figure row can overflow a text list even when its label can give it room
- where: packages/ui/src/components/DetailList/DetailList.module.css:3 (.list)
- scenario: A narrow inline list uses the default text mode and one row opts into figures. With a long single-word label and a value like 12.345, the auto label track can grow at the expense of the value track because its minimum is zero. The figure cell then protrudes past its track or into the neighboring pair in auto columns. Its minimum figure width should participate in sizing the track, as it does when the whole list uses figures mode.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/DetailList.tsx (if exposing the effective row mode for track sizing)
- size: design
- cause: the grid's track minimum follows list mode only
- confidence: likely

## Two contained dialogs opened in one render make each other inert
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:77 (inertOutside)
- scenario: Render two controlled dialogs in the same contained root and change both open props from false to true in one commit. Both portals are present before either passive effect takes its initial sibling snapshot. Each effect holds the other portal, leaving both dialogs non-interactive. The top dialog should stay interactive while the lower one is held.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: the initial sibling scan cannot distinguish overlays above and below the modal
- confidence: sure

## A contained dialog keeps holding elements that leave its root
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:81 (inertOutside)
- scenario: While a contained dialog stays open, move a toolbar from its root into the surrounding page. The toolbar remains inert there until the dialog closes. Repeatedly replacing a direct child also keeps every discarded subtree strongly referenced by the open dialog's hold list. The dialog should release each hold when its element leaves the covered area.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the observer processes additions only and the hold list retains removed nodes
- confidence: sure

## An explicit auto placement value disables the dialog's size cap
- where: packages/ui/src/components/Dialog/Dialog.module.css:46 (.modal)
- scenario: A theme sets --wzl-dialog-top and --wzl-dialog-left to their declared default, auto, to reset inherited placement. The dialog centers, but the two calc expressions receive the keyword auto and become invalid. A long dialog can extend beyond the viewport instead of scrolling within the centered size caps.
- evidence: read
- severity: medium
- fix: packages/theme/src/hooks/panels.ts (if changing how the reset is documented)
- size: function
- cause: a custom-property fallback does not replace a defined auto keyword
- confidence: sure

## A wide footer can push dialog actions beyond the viewport
- where: packages/ui/src/components/Dialog/Dialog.module.css:287 (.footer)
- scenario: Open a confirm dialog on a phone-sized viewport with three localized action buttons whose minimum widths total more than the capped dialog width. The footer stays on one flex line, and end alignment sends the first actions beyond the inline-start edge. Users should be able to reach the actions when they cannot fit on one line.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: the action row neither wraps nor provides its own scroll area
- confidence: sure

## Fixed-height dialog chrome can put its footer outside a short viewport
- where: packages/ui/src/components/Dialog/Dialog.module.css:254 (.header)
- scenario: Open a dialog with a wrapping heading and footer actions in a short contained preview or a zoomed viewport. If the header and footer together exceed the available height, both refuse to shrink, and the body reaches its minimum without bringing the footer back inside the frame. The body is the only scroll area, so the footer can remain clipped even when the user scrolls.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: only the body can scroll while the header and footer are rigid
- confidence: sure

## Mounting an inline dialog preview can steal keyboard focus
- where: packages/ui/src/components/Dialog/Dialog.tsx:116 (Dialog)
- scenario: Editing a form reveals a newly mounted inline dialog preview alongside the focused input. The React Aria dialog primitive moves focus into its dialog element on mount when focus is outside it. The preview should leave focus in the form so the user can continue typing.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the inline preview uses the modal dialog's focus-managing primitive
- confidence: likely

## The grade dot shifts a detail row's baseline away from its value text
- where: packages/ui/src/components/DetailList/DetailList.module.css:54 (.value)
- scenario: Compare an ordinary detail row with a graded row that has the same single-line text. The value flex box uses its first item's synthesized baseline when its children are center-aligned. In the graded row that item is the empty dot, so the label aligns with the bottom of the dot instead of the text baseline.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the decorative dot is the first item in a flex box without baseline-aligned children
- confidence: likely

## Auto columns collapse the list's intrinsic width in shrink-to-fit layouts
- where: packages/ui/src/components/DetailList/DetailList.module.css:14 (.frame)
- scenario: Put a DetailList with columns="auto" inside an inline-block inspector or a fit-content track without an explicit width. Its wrapper's inline-size containment excludes the list from intrinsic sizing, so the host can collapse to zero content width even for a short label and value. The list should still have a usable single-column layout when its host sizes from its content.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/DetailList.tsx (if moving the query to a different container)
- size: design
- cause: the query wrapper suppresses all intrinsic width contribution by the list
- confidence: sure

## A dialog's accessible description never reaches the dialog element
- where: packages/ui/src/components/Dialog/Dialog.tsx:162 (Dialog)
- scenario: Open an alertdialog with title="Delete this layer?" and aria-describedby pointing to a paragraph explaining the irreversible action. The component passes the description prop toward the overlay, while each branch gives the element with the dialog role only aria-label. Assistive technology querying the alertdialog has no explicit association with the warning.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: accessible naming props are split between the overlay and the dialog role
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
<!-- done: 11 findings, files read: 13 -->
