## Escape leaves a stencil pointer session alive after the palette unmounts
- where: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:79 (StencilPalette)
- scenario: Hold a stencil, press Escape, and unmount the step while still holding the pointer, for example by navigating with the keyboard. The canceled carry has already been removed from the cleanup set, and the replacement session is never added. It continues listening after teardown and can arm click suppression in the window on release. Unmount should end both kinds of session.
- evidence: read
- severity: low
- fix:
- size: function
- cause: untracked release session
- confidence: sure

## Explicitly unpainted insert styles pick up preference colors
- where: apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx:54 (BoxInsert)
- scenario: Call the registered box insert with the documented style values `fill: null` and `stroke: null`. Both paint channels use the preferences because of the nullish fallback. The insert contract distinguishes an omitted channel, which uses the default, from an explicit None, which leaves that channel unpainted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: null and omitted style treated alike
- confidence: sure

## A canceled stencil drag can insert a box when the window regains focus
- where: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:77 (StencilPalette)
- scenario: Start dragging from Note, switch away from the browser using the keyboard while still holding the mouse, return, then release over Note. Window blur cancels the carry and its preview, but only Escape installs release-click suppression. A browser click from the original press and release still reaches Note and inserts it at the view center. A canceled drag should insert nothing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release suppression only covers Escape
- confidence: likely

## Changing the selected boxes can leave the paint editor working on the old selection
- where: apps/guide-stoat/src/steps/27-clipboard/StylePanel.tsx:23 (PaintRow)
- scenario: Start a paint drag on one selected box and use a second pointer on the Boxes list to select a different box before releasing. The same PaintRow and action edit stay mounted, so the field for the new selection displays the in-progress paint. The action has captured the old IDs at its first preview and updates and commits those IDs even though the row now describes the new selection. The field should end the old edit when its target set changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paint control lifetime excludes targets
- confidence: likely

## Long box names hide the page column
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.css:193 (.stoat-list-row)
- scenario: Group several ordinary boxes or draw a box with a long label, then inspect its row with the sidebar at its minimum width. The first flex item retains its automatic minimum width under the ItemList row's nowrap rule, pushing the page name past the clipped label wrapper. The name should truncate within its own share so the page stays visible.
- evidence: read
- severity: low
- fix:
- size: line
- cause: automatic flex minimum under nowrap
- confidence: sure

## The color slider announces the starting swatch while previewing another
- where: apps/guide-stoat/src/steps/27-clipboard/BoxColorSlider.tsx:30 (BoxColorSlider)
- scenario: Drag Start's slider from its opening blue swatch to purple. The slider changes the thumb's numeric value during preview, but its static valueText still comes from the stored blue fill. SliderThumb uses that text for aria-valuetext, so it announces blue while the canvas previews purple. The spoken value should track the previewed stop.
- evidence: read
- severity: low
- fix:
- size: function
- cause: thumb text derived only from committed fill
- confidence: sure

## A color drag can write to the replacement Start box
- where: apps/guide-stoat/src/steps/27-clipboard/BoxColorSlider.tsx:42 (BoxColorSlider)
- scenario: Open a saved Stoat document, then start dragging Start's color while the selected file is still being read. If the read finishes during the drag, loadState replaces the nodes in place and the loaded Start can have the same ID. The slider stays mounted with the same scene and ID and its release writes to the newly opened box. The old gesture should stop when its target's incarnation changes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: live edit identifies its target only by ID
- confidence: likely

## Extending a clicked range with the keyboard drops its original anchor
- where: apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx:79 (SelectionList)
- scenario: Click the first box row, Shift-click the third selectable row, and press Shift+Down with focus on that third row. The click policy selects from the first row through the third, but ItemList has reset its own anchor to the third. The keyboard range replaces the selection with the third and fourth rows. The same range extension should keep the first row as the anchor.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ItemList/useRowInput.ts
- size: design
- cause: separate click and navigation anchors
- confidence: sure

## Files read
apps/guide-stoat/src/steps/27-clipboard/BoxColorSlider.tsx
apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx
apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx
apps/guide-stoat/src/steps/27-clipboard/Stoat.css
apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
apps/guide-stoat/src/steps/27-clipboard/StylePanel.tsx
<!-- done: 8 findings, files read: 7 -->
