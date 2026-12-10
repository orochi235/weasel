## DataGrid's default accessor drops values exposed by class getters
- where: packages/ui/src/components/DataGrid/rowSort.ts:9 (valueOf)
- scenario: Pass class instances with an own id and a prototype getter for score, then add a score column without an explicit accessor. The default property read treats every score as missing, so cells are blank and sorting leaves the input order. The documented row[column.id] read would display and sort the getter values.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: own-property check excludes prototype getters
- confidence: sure

## Automatic DetailList columns overflow with a shared label rail
- where: packages/ui/src/components/DetailList/DetailList.module.css:16 (automatic column container query)
- scenario: At a 20rem list width, set the supported label rail to 10rem and use columns="auto". The query enables two fixed 10rem label tracks plus three positive column gaps before either value track gets any space. The grid extends past its container even though one label-value pair fits.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed breakpoint ignores track and gap widths
- confidence: sure

## Two contained dialogs opened in one commit make both dialogs inert
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:77 (inertOutside)
- scenario: Mount two open dialogs in one contained root, or set both open in a single update. Both portal nodes already exist when the effects run, so each marks the other inert. The upper dialog should remain interactive while the one beneath it is held.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: initial sibling scan has no overlay stack order
- confidence: sure

## A contained dialog retains removed background elements and leaves them inert after they move out
- where: packages/ui/src/components/Dialog/ContainedModal.tsx:70 (inertOutside)
- scenario: While a contained dialog stays open, move a held toolbar from its root to the surrounding page. The toolbar remains inert there until the dialog closes. A live feed or other repeatedly replaced list of direct siblings also leaves all the removed DOM subtrees strongly referenced until close.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: holds are added but never released on removal
- confidence: sure

## An explicitly centered dialog loses its size caps
- where: packages/ui/src/components/Dialog/Dialog.module.css:46 (modal max-width and max-height)
- scenario: Set the placement hooks to their documented default value of auto to recenter a dialog whose ancestor sets a placement. The insets center the dialog but auto inside calc makes the size caps invalid. A long dialog can now extend outside the overlay instead of scrolling within it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement keyword substituted into size arithmetic
- confidence: sure

## Short viewports can cut off dialog actions even with a scrolling body
- where: packages/ui/src/components/Dialog/Dialog.module.css:254 (header and footer layout)
- scenario: Open a dialog with a wrapping, multi-line heading and an action footer in a short contained preview or a heavily zoomed viewport. When the header and footer together exceed the modal's height cap, neither can shrink and only the body can scroll. Footer controls can end up beyond the viewport with no way to scroll to them.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: inflexible header and footer outside the scroll region
- confidence: sure

## Automatic DetailList sizing collapses in an intrinsically sized parent
- where: packages/ui/src/components/DetailList/DetailList.module.css:14 (frame)
- scenario: Put a DetailList with columns="auto" in an auto-width inline-block. Inline-size containment removes the list's contributions to the wrapper's intrinsic width, so the parent can shrink to zero and the rows overflow. The same list with columns={1} sizes the parent from its labels and values.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DetailList/DetailList.tsx
- size: design
- cause: query container removes intrinsic sizing
- confidence: sure

## The DetailList story gives stale action metadata and a dead source button
- where: packages/ui/src/components/DetailList/DetailList.stories.tsx:25 (rows)
- scenario: Inspect the default story for select.collapseDeferred. It lists scene and poseDescriptor as dependencies even though the action only requires selection. The source button does nothing when activated and points to a path that has moved to packages/editing/src/tools/select/collapseDeferred.ts.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale example metadata and missing source destination
- confidence: sure

## Dialog's documented custom header scrolls away with the body
- where: packages/ui/src/components/Dialog/Dialog.tsx:99 (Dialog)
- scenario: Follow the title prop documentation by omitting title and passing a custom header as a child. All children go inside the scrolling body, so the header scrolls away with long content, while wiring onOpenChange can still create a separate default header with the close button.
- evidence: read
- severity: low
- fix:
- size: function
- cause: documented header slot has no render path
- confidence: sure

## The read-only story's action button has no observable action
- where: packages/ui/src/components/Disabled/Disabled.stories.tsx:25 (Controls)
- scenario: Open the read-only story and activate Export to verify its claim that action buttons still work. The button has neither a handler nor a default form action, so activation has no effect in any of the three story variants.
- evidence: read
- severity: low
- fix:
- size: function
- cause: example action is unwired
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

<!-- done: 10 findings, files read: 13 -->
