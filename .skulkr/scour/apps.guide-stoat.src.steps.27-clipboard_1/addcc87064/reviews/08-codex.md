## An Escape-canceled stencil press can outlive the palette
- where: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:79 (StencilPalette)
- scenario: Hold a stencil, press Escape, then unmount the guide step while still holding the pointer. The cancel handler removes the carry from the tracked set and opens a second pointer session whose handle is discarded. That session survives unmount, keeps its document and window listeners, and can still suppress a click when the pointer is released over the replacement UI. Unmount should tear down both kinds of session.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: untracked release session
- confidence: sure

## The color slider stays at the old swatch throughout a drag
- where: apps/guide-stoat/src/steps/27-clipboard/BoxColorSlider.tsx:31 (BoxColorSlider)
- scenario: Drag Start's color from its opening blue to orange and hold before releasing. The box previews orange through the override, but the controlled Slider still receives the stored blue index and value text, so the thumb and its accessible value stay at blue. They should track the preview and return to the stored value on cancel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: thumb reads committed value during preview
- confidence: sure

## An explicit None insert paint becomes the default box color
- where: apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx:54 (BoxInsert)
- scenario: Use the documented InsertExtrasByKind box insert with style { fill: null, stroke: null }. InsertStyle documents null as no paint and omitted keys as the dep's choice. The box dep substitutes the preference colors for both nulls, so the inserted box has a visible fill and outline.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nullish fallback conflates None with omission
- confidence: sure

## An image on the backdrop layer is absent from the Boxes list
- where: apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx:23 (listedOf)
- scenario: Unlock the visible backdrop layer in Paint order, then drop a PNG onto the pasteboard away from both pages. The image handler uses the delegated kit insert, which puts the root image on the first visible unlocked layer, now backdrop. The image is in the scene but has no Picture row and is absent from the list's range order. Picture rows should include images on that layer too.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: list hardcodes one layer
- confidence: sure

## One stencil release can suppress a different pointer's click
- where: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:72 (StencilPalette)
- scenario: Hold a primary finger on Note, then drag a second finger from Risk and release it. If the secondary touch produces no compatibility click, the window-wide blocker stays armed. Lift the first finger as a tap within 500 ms, with no intervening press or key, and its click is swallowed. Dropping Risk should leave the independent Note tap alone. The Escape release path arms the same unscoped blocker.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/pointerSession/swallowClick.ts
- size: function
- cause: click suppression ignores pointer identity
- confidence: likely

## The overview requires horizontal scrolling in a narrow stacked panel
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:289 (StoatEditor)
- scenario: Mount the guide step in a 240 CSS pixel-wide frame. The app's horizontal padding and sidebar border leave less than 240 pixels for the overview, but its canvas and fit calculation use a fixed 240-pixel width. The overview's right edge is outside the sidebar's visible area and needs a horizontal scroll, even after the panels stack. The overview should fit the available width.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/Stoat.css
- size: function
- cause: fixed overview width in stacked layout
- confidence: sure

## Files read

apps/guide-stoat/src/steps/27-clipboard/BoxColorSlider.tsx
apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx
apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx
apps/guide-stoat/src/steps/27-clipboard/Stoat.css
apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
apps/guide-stoat/src/steps/27-clipboard/StylePanel.tsx

<!-- done: 6 findings, files read: 7 -->
