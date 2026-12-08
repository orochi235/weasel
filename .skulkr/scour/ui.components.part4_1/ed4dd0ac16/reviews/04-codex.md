## Floating panel drops use the last move instead of the release position
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:184 (useFloatingPlacement)
- scenario: Press at x=100, move to x=200, then release at x=220 before another move arrives. The callback commits the x=200 result. If the release is the first event past the threshold, startThresholdDrag activates on pointerup but the hook's moved flag stays false and the callback never fires. Both releases should use the actual pointerup coordinates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: onEnd ignores the release event
- confidence: sure

## An open floating panel keeps stale geometry when its border box changes
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:128 (useFloatingPlacement)
- scenario: Give a bottom-right panel a fixed content width and toggle its padding or border width. The default content-box ResizeObserver sees the same size and does not deliver the new borderBoxSize. The panel grows toward the right edge and loses its configured inset, which should stay constant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: content-box observation for border-box measurements
- confidence: sure

## A floating panel keeps stale geometry when only container padding changes
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:128 (useFloatingPlacement)
- scenario: Increase the right padding of a content-box container with a fixed content width. The absolute containing block grows, yet the content observer does not deliver a new entry. A right-anchored panel stays at the old x coordinate instead of moving with the right edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: content-box observation for padding-box measurements
- confidence: sure

## A detached floating panel still reports a measured placement
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:113 (useFloatingPlacement)
- scenario: Keep the hook mounted and remove its conditional panel after it has been positioned. The layout effect drops its observer targets but leaves both measurements, so placed remains true and style still uses the departed panel's position. If a replacement appears before the new measurements arrive, those same stale dimensions can position it. Placed should describe the current targets.
- evidence: read
- severity: low
- fix:
- size: function
- cause: measured dimensions survive target removal
- confidence: sure

## Drag travel is multiplied by the scale of the floating panel's containing block
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:180 (useFloatingPlacement)
- scenario: Put the panel in a positioned container under transform: scale(2). Move the pointer 40 viewport pixels away from any snapping corner or edge. The hook adds 40 local CSS pixels to left, which moves the panel 80 viewport pixels instead of following the pointer by 40 pixels.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: viewport deltas applied in local coordinates
- confidence: sure

## Vertical writing mode swaps width and height in the resize measurement
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:52 (borderBoxOf)
- scenario: A vertical-rl panel measures 80 pixels wide by 160 high. The initial offset measurements are correct, but the observer replaces them with width 160 and height 80. Right and bottom anchors then position the panel against the wrong footprint.
- evidence: read
- severity: low
- fix:
- size: function
- cause: logical dimensions used as physical dimensions
- confidence: sure

## The panel's drag opt-out is ignored inside an open shadow root
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:69 (isInteractive)
- scenario: A custom element inside the panel renders a plain scrub region marked data-no-drag inside its open shadow root. The pointerdown reaches the panel with the custom element as target. The opt-out check never visits the inner region, so dragging that region can move the entire panel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: opt-out check uses the retargeted event
- confidence: sure

## Pointer presses inside a portaled panel child can drag the panel
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:157 (useFloatingPlacement)
- scenario: A panel child opens a React portal and a user presses and drags on plain text in the portal. React bubbles the press through the panel even though the portal DOM is elsewhere. The handler opens a gesture on the panel and moves it in response to the portal interaction. It should only claim presses inside the panel's DOM or composed subtree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: React bubbling is treated as DOM containment
- confidence: sure

## Removing the panel before the drag threshold still allows a drop
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:113 (useFloatingPlacement)
- scenario: Press a panel, then hide its conditional element while keeping the hook mounted, before moving past the threshold. The press never captured the mouse, so removing it produces no lost-capture event. A subsequent move and release still drive the document session and can commit a placement for the removed panel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: gesture cleanup follows hook unmount but not panel replacement
- confidence: sure

## A registered outline family can hide that the current variant renders in another family
- where: packages/ui/src/components/FontOptions/fontOptions.ts:56 (fontFamilyOptions)
- scenario: Register only an outline family's 400 normal face, then show options for text using that family at 700 italic under the substitute policy with a loaded default. The outline resolver needs an exact variant and falls back, but the picker labels the current family bare because its regular face put it in available. The current value should identify the substitute that actually paints.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: family membership bypasses variant resolution
- confidence: sure

## Font family options can stay stale after canvas auto-enrollment
- where: packages/ui/src/components/FontOptions/fontOptions.ts:100 (useFaceGeneration)
- scenario: Mount a font picker, then render text in another family for the first time under the canvas fallback policy. Resolving the text adds that family to listCanvasFonts, but auto-enrollment does not advance faceGeneration or notify the picker. Even a glyph-bake notification leaves its snapshot unchanged. The new family should appear without an unrelated rerender.
- evidence: read
- severity: medium
- fix: packages/font/src/dynamic/dynamicAtlas.ts
- size: function
- cause: catalog changes are missing from the subscription signal
- confidence: sure

## The color token table overflows and can misalign its headers on narrow screens
- where: packages/ui/src/components/Foundations/Foundations.module.css:227 (.colorsRow)
- scenario: Open the Colors story with 320 CSS pixels of content width. The fixed 220px token track plus the row's gaps and padding leave at most 52px total for two swatch-and-value tracks. Their automatic minimums force data rows beyond the table width while the text-only header can use narrower tracks. The full rows and their labels should remain visible and aligned at that width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent row grids with inflexible minimum widths
- confidence: sure

## Eager atlas registration leaves mounted font pickers stale until the fetch settles
- where: packages/ui/src/components/FontOptions/fontOptions.ts:100 (useFaceGeneration)
- scenario: Open a picker and call registerFont with the default eager behavior to add a weight while its atlas is downloading. A fresh call to fontWeightOptions includes the weight immediately because the registry includes in-flight variants. The mounted picker receives no generation change until the download settles, so the two views can disagree throughout a slow or stalled fetch.
- evidence: read
- severity: low
- fix: packages/font/src/registerFont.ts
- size: function
- cause: eager registration signals settlement but not insertion
- confidence: sure

## The font weight specimen can push its italic sample outside the card
- where: packages/ui/src/components/Foundations/Foundations.module.css:162 (.weightRow)
- scenario: Use the Text story in a 320px-wide pane and turn the sample size up to 48px. In the mono specimen, a single five-letter sample word is about 144px wide. The fixed 130px label, two gaps, and the separate italic column take the minimum row width beyond the card's usable width, pushing the italic sample past the card. The specimens should remain readable at the offered sample size.
- evidence: read
- severity: low
- fix:
- size: function
- cause: specimen columns cannot reflow at large sample sizes
- confidence: sure

## An explicit container can be measured in a different coordinate space from the panel
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:111 (useFloatingPlacement)
- scenario: Pass containerRef for a 400px-wide static wrapper that begins 100px from the left of a positioned ancestor. The hook measures the wrapper but applies left and top relative to the positioned ancestor. A top-left panel with a 12px inset paints at x=12 instead of x=112 relative to that ancestor.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: measured container origin is assumed to equal the CSS containing block origin
- confidence: sure

## Files read

packages/ui/src/components/FloatingPanel/FloatingPanel.tsx
packages/ui/src/components/FloatingPanel/dragPlacement.ts
packages/ui/src/components/FloatingPanel/index.ts
packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts
packages/ui/src/components/FontOptions/fontOptions.ts
packages/ui/src/components/FontOptions/index.ts
packages/ui/src/components/Foundations/Foundations.module.css

<!-- done: 15 findings, files read: 7 -->
