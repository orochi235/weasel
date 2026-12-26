## Canceling a stencil drag with Escape leaves a pointer session after palette teardown
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:117 (StencilPalette)
- scenario: Start carrying a stencil, press Escape with the pointer still down, and unmount Stoat before releasing. The original carry is removed from the cleanup set and the replacement session is never added. It keeps its document and window listeners after teardown, and its eventual pointerup can still arm click suppression on the window. Unmounting the palette should end all sessions it opened.
- evidence: read
- severity: low
- fix:
- size: function
- cause: untracked Escape release session
- confidence: sure

## Frame readout keeps displaying the previous canvas's count when its canvas is removed
- where: apps/guide-stoat/src/steps/40-export/FrameReadout.tsx:23 (FrameReadout)
- scenario: Let a canvas report a frame, then pass null through the nullable canvas prop. The old subscription stops, but its count stays on screen indefinitely and can be combined with a new total. A readout without a current frame should display “Waiting for a frame”.
- evidence: read
- severity: low
- fix:
- size: line
- cause: frame count retained across canvas changes
- confidence: sure

## Drawing in an entered group inserts the box on the page outside the group
- where: apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:38 (BoxInsert)
- scenario: Enter an unlocked group with the canvas, then draw a box inside it. The insert action resolves snapping relative to the entered group, but the commit chooses a parent using only the page at the press point. Moving the group afterward leaves the new box and label behind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit drops insertInto and canDropInto
- confidence: sure

## Locking the boxes layer does not gate all insert paths
- where: apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:29 (BoxInsert)
- scenario: Use the Order tab to unlock the backdrop and lock the boxes layer, then drop an image on the pasteboard. The delegated insert selects the unlocked backdrop instead of refusing the insert. A box committed directly through the dep under the same lock still attempts to insert onto the locked boxes layer, which the scene rejects. The boxes layer lock should make both commits return null without editing the document.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing commit-time layer lock check
- confidence: sure

## Pasteboard image drops can disappear from the Boxes list
- where: apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:30 (BoxInsert)
- scenario: Unlock the backdrop in the Order tab and drop a picture on the pasteboard while Boxes is unlocked. The default insert uses the first unlocked layer, Backdrop. The image is visible on the canvas but SelectionList only reads the boxes layer, so the picture has no row and is missing from list-based range selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: delegated inserts keep the default layer
- confidence: sure

## Box insertion turns explicit None paints into preference colors
- where: apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:43 (BoxInsert)
- scenario: Commit a box with the declared InsertDep input `{ kind: 'box', style: { fill: null, stroke: null } }`, the style exercised by the previous chapter's insert test. Both null paints become preference colors through nullish coalescing. Only omitted paints should use preferences, and explicit None should produce no fill or outline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: null and absent paint conflated
- confidence: sure

## Box insertion drops the minimum size used to draw the box
- where: apps/guide-stoat/src/steps/40-export/BoxInsert.tsx:41 (BoxInsert)
- scenario: Commit a box with `minSize: { width: 60, height: 40 }` through InsertDep, as the preceding chapter's insert test does. The insertion action honors the minimum when drawing the box, but the commit omits it from BoxData, so the saved box has no such resize constraint.
- evidence: read
- severity: low
- fix:
- size: line
- cause: minSize discarded during data construction
- confidence: sure

## The color slider announces the old swatch during preview
- where: apps/guide-stoat/src/steps/40-export/BoxColorSlider.tsx:31 (BoxColorSlider)
- scenario: Drag Start's color slider from blue to purple and hold the pointer down. The slider's working numeric value moves and the box previews purple, but aria-valuetext still comes from the stored blue fill until release. The accessible value should describe the swatch the slider is previewing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: value text is derived only from committed data
- confidence: sure

## Holding Enter or Space on a stencil inserts a box on every repeat
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:76 (StencilPalette)
- scenario: Focus a stencil and hold Space or Enter for a second. The browser repeats keydown, rowKey reports activation each time, and each activation ingests another box at the same location. One sustained press should insert a single box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: repeated activation keydowns are treated as new presses
- confidence: sure

## A stencil drag canceled by window blur can still insert through click
- where: apps/guide-stoat/src/steps/40-export/StencilPalette.tsx:116 (StencilPalette)
- scenario: Move a pressed stencil past drag slop, blur the window with the button down, then release over the original row when the page receives the release and click. Blur removes the carry and ghost, but the row's click handler still ingests the stencil. The preceding chapter exercised this sequence in its blur regression test.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release suppression handles Escape alone
- confidence: sure

## Resizing the sidebar moves the seam against the pointer in RTL
- where: apps/guide-stoat/src/steps/40-export/Panels.tsx:42 (Panels)
- scenario: Mount Stoat in an RTL frame and drag the seam right to expand the sidebar on the left. The flex row puts the sidebar on the left, but the unconditional invert prop makes rightward movement shrink it. ArrowRight likewise moves the seam in the opposite direction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize direction hard-coded for LTR
- confidence: sure

## A narrow frame pushes the sidebar and resize seam beyond the workspace
- where: apps/guide-stoat/src/steps/40-export/Stoat.css:65 (.stoat-body)
- scenario: Open the export step in a 600 px-wide frame, the width used by the preceding chapter's layout test. The fixed 560 px canvas, the seam, and the nonshrinking sidebar with a minimum 240 px content width stay in one row. Part of the sidebar is pushed beyond the visible frame even at its minimum width. The layout should keep both the workspace and panels usable at that width.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx, apps/guide-stoat/src/steps/40-export/Panels.tsx
- size: design
- cause: fixed minimum widths with no narrow layout
- confidence: sure

## Group names in the Boxes list include raw IDs of connections
- where: apps/guide-stoat/src/steps/40-export/SelectionList.tsx:33 (nameOf)
- scenario: Connect two boxes and group them with their link. The group's Boxes row recursively names the link, which has no label child and falls back to its internal id, yielding a row like “Group (Work, Done, link-id)”. The list excludes link rows, so the group summary should use its listed members as in the preceding chapter.
- evidence: read
- severity: low
- fix:
- size: function
- cause: group naming bypasses the row filter
- confidence: sure

## Long page titles can hide both the box name and the page name in a row
- where: apps/guide-stoat/src/steps/40-export/Stoat.css:186 (.stoat-list-page)
- scenario: Rename a page to a descriptive title wider than the Boxes tab, then open that tab at the minimum sidebar width. The page span refuses to shrink, the box name can collapse to zero width, and ItemList clips the overflowing page title without ellipsis. Both fields should retain readable space and indicate truncation where needed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded nonshrinking page label
- confidence: sure

## The color slider gives a translucent swatch the same value text as an opaque swatch
- where: apps/guide-stoat/src/steps/40-export/BoxColorSlider.tsx:13 (boxColorOf)
- scenario: Select Start and change only fill opacity in the Style inspector, leaving its palette color intact. The slider still reports only the hex value, so a screen reader receives the same description at 30% and 100% opacity. The earlier chapter's control reports the opacity alongside the swatch when it differs from full opacity.
- evidence: read
- severity: low
- fix:
- size: line
- cause: swatch text omits paint opacity
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/BoxColorSlider.tsx
apps/guide-stoat/src/steps/40-export/BoxInsert.tsx
apps/guide-stoat/src/steps/40-export/FrameReadout.tsx
apps/guide-stoat/src/steps/40-export/Inspector.tsx
apps/guide-stoat/src/steps/40-export/Panels.tsx
apps/guide-stoat/src/steps/40-export/SelectionList.tsx
apps/guide-stoat/src/steps/40-export/StencilPalette.tsx
apps/guide-stoat/src/steps/40-export/Stoat.css

<!-- done: 14 findings, files read: 8 -->
