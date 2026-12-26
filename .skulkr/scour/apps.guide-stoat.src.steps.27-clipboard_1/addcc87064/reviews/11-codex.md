## Box insertion replaces an explicit None fill or stroke with the preference color
- where: apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx:54 (BoxInsert commit)
- scenario: A caller using Stoat's documented box insert extension supplies `style: { fill: null, stroke: null }` to insert an unpainted box. Both nulls become preference colors, even though InsertStyle reserves null for None and an omitted key for the dep's default.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: nullish fallback conflates None with omission
- confidence: sure

## Escape leaves a pointer session running after the stencil palette unmounts
- where: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:79 (StencilPalette press)
- scenario: Start a stencil carry, cancel it with Escape, then navigate to another guide step with the pointer still held. The carry has already been removed from the tracked set. The replacement noncapturing session survives palette teardown and can arm a window-wide click swallow when that pointer is released on the new step.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: Escape release watcher is excluded from cleanup
- confidence: sure

## Shift-arrow starts a new range after a shift-click
- where: apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx:84 (SelectionList)
- scenario: Click Start, Shift-click Later, then press Shift+Up with Later focused. The click range starts at Start, but ItemList resets its navigation anchor to Later on the Shift-click. The keyboard handler replaces the selection with Lane through Later instead of shrinking the existing Start-to-Later range to Start through Lane.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx, packages/ui/src/components/ItemList/useRowInput.ts
- size: design
- cause: clicks and navigation maintain separate range anchors
- confidence: sure

## Long box and group names clip the page name out of the Boxes list
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.css:193 (.stoat-list-row)
- scenario: Rename Work to a long sentence while the sidebar is narrow. The label span's automatic flex minimum is its unwrapped text width, so it pushes the page span past the ItemList row's clipping edge. The row should retain the page name while fitting the box name to the available width.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: the name flex item cannot shrink below its text width
- confidence: sure

## Start's color slider announces the old swatch while previewing a new one
- where: apps/guide-stoat/src/steps/27-clipboard/BoxColorSlider.tsx:31 (BoxColorSlider)
- scenario: Drag Start's slider from blue to purple and hold it there. The local slider edit updates the thumb's numeric value while preserving its authored valueText. Stoat reads that text from stored scene data, which the preview leaves alone, so the visible preview is purple while the slider's accessible value still names blue.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: value text is attached to the stored thumb instead of derived from the displayed value
- confidence: sure

## The guide's stencil placement rule disagrees with insertion into an entered group
- where: apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx:31 (BoxInsert siteFor)
- scenario: Enter the Work and Done group, then carry Note to a blank spot on the same page outside that group's bounds. Chapter 27 says a stencil picks only the page under its middle. The insert supplies the entered group as `into`, which takes precedence over the page at the pointer, and the stencil becomes a child of that group.
- evidence: read
- severity: low
- fix: docs/guide/content/27-clipboard-drop-and-paste.md
- size: line
- cause: the documented placement rule omits the entered-group precedence
- confidence: sure

## A box's declared insertion minimum disappears after creation
- where: apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx:52 (BoxInsert commit)
- scenario: Configure the documented custom box insert with a per-box minimum of 100 by 70. InsertExtrasCommon carries that minimum through the insert action, but BoxInsert omits it from the node data. A subsequent resize can take the box down to Stoat's general 60-by-40 clamp instead of honoring its own minimum.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/model.ts
- size: line
- cause: typed minSize is discarded when building box data
- confidence: sure

## Files read

apps/guide-stoat/src/steps/27-clipboard/BoxColorSlider.tsx
apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx
apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx
apps/guide-stoat/src/steps/27-clipboard/Stoat.css
apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
apps/guide-stoat/src/steps/27-clipboard/StylePanel.tsx

<!-- done: 7 findings, files read: 7 -->
