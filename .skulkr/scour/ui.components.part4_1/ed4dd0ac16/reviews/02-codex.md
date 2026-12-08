## Floating drags discard release coordinates
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:184 (useFloatingPlacement)
- scenario: Press at x=100 and release at x=160 without a delivered pointermove → startThresholdDrag activates on pointerup but the hook sees moved=false and drops the drag. If a move was delivered at x=130, the hook commits that older position. The actual pointerup should determine the drop in both cases.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: end handler ignores the terminating event
- confidence: sure

## A new panel can inherit the old panel's active drag
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:113 (useFloatingPlacement)
- scenario: Keep the hook mounted but replace its keyed panel after a pointerdown and before threshold capture → the old session's document listeners can still turn the next move and release into a drag of the replacement panel and call its latest callback. Replacing or removing the drag origin should cancel that session.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag lifetime tied to hook unmount instead of drag origin
- confidence: likely

## Border or padding changes can leave the floating panel misaligned
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:128 (useFloatingPlacement)
- scenario: Increase the right border of a right-snapped panel with a fixed content width → its border box grows but the default content-box observer has no change to report, and the panel overhangs its intended inset. The same issue affects a fixed-content container whose padding changes, because the observed content box stays constant while the placement area changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: observed box differs from the box used for layout
- confidence: sure

## Observer measurements swap panel width and height in vertical writing modes
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:53 (borderBoxOf)
- scenario: Place a physical 80-by-160 panel with writing-mode: vertical-rl in the bottom-right corner → the initial offsets are correct, then the first resize report treats it as 160-by-80 and moves it left and down. Physical positioning needs the physical border-box width and height.
- evidence: read
- severity: low
- fix:
- size: function
- cause: logical sizes used as physical dimensions
- confidence: sure

## Floating drags travel at the wrong speed in a scaled container
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:180 (useFloatingPlacement)
- scenario: Drag a panel away from edges inside a container with transform: scale(0.5) → moving the pointer 100 viewport pixels adds 100 local pixels to the position, moving the panel only 50 viewport pixels. The panel should track the pointer in the container's coordinate space.
- evidence: read
- severity: low
- fix:
- size: design
- cause: viewport deltas applied to local layout coordinates
- confidence: sure

## Clicking a portaled control can start a floating panel drag
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:158 (useFloatingPlacement)
- scenario: Render a menu as a React portal from inside the panel and press on one of its buttons → React bubbles pointerdown to the panel, but the physical containment check cannot find the panel above the button. The hook opens a panel drag and can take capture if the pointer moves. Presses outside the panel's DOM subtree should leave its drag untouched.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: React event ancestry mistaken for DOM containment
- confidence: sure

## Shadow-root content can lose its drag opt-out
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:69 (isInteractive)
- scenario: A web component inside the panel has a drag surface marked data-no-drag inside its open shadow root → pointerdown is retargeted to the shadow host, so closest() misses the marker and the panel can take over the drag. The opt-out should be read from the composed press path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drag opt-out uses retargeted event target
- confidence: sure

## The font picker can hide a substitution for a registered family
- where: packages/ui/src/components/FontOptions/fontOptions.ts:55 (fontFamilyOptions)
- scenario: Register a normal 400 outline for family A and a usable default family B, then request A at 700 italic → outline lookup requires an exact variant, so the resolver can substitute B. Since A is present in the family list, the picker labels it simply A and skips the supplied weight and style. The current entry should identify B when B is what paints.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: family membership used as a proxy for variant resolution
- confidence: sure

## Rendering font options can evict a face and notify subscribers during render
- where: packages/ui/src/components/FontOptions/fontOptions.ts:33 (unregisteredLabel)
- scenario: Render a picker for a new, unregistered font while the canvas fallback policy is active and the dynamic face cache is full → the label lookup creates a face and evicts an existing one. Eviction synchronously calls notifyGlyphReady, which can schedule updates on other mounted pickers while React is rendering this picker. A label read should leave the face cache and other subscribers undisturbed.
- evidence: read
- severity: medium
- fix: packages/font/src/resolveFontVariant.ts
- size: design
- cause: render-time label lookup invokes the mutating paint resolver
- confidence: sure

## Foundation color swatches overflow narrow viewports
- where: packages/ui/src/components/Foundations/Foundations.module.css:227 (.colorsRow)
- scenario: Open the Colors story in a 320px-wide preview → the fixed 220px token column, two 12px gaps, and 24px row padding leave at most 52px for both theme columns combined. Even the two chips alone need 56px before borders, gaps, or values, so the day column overflows instead of fitting in the preview.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed token track plus unshrinkable swatch contents
- confidence: sure

## Files read

packages/ui/src/components/FloatingPanel/FloatingPanel.tsx
packages/ui/src/components/FloatingPanel/dragPlacement.ts
packages/ui/src/components/FloatingPanel/index.ts
packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts
packages/ui/src/components/FontOptions/fontOptions.ts
packages/ui/src/components/FontOptions/index.ts
packages/ui/src/components/Foundations/Foundations.module.css

<!-- done: 10 findings, files read: 7 -->
