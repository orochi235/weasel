## The reflection grid overflows narrow site content
- where: apps/site/demos/ToolReflectionDemo.module.css:10 (.grid)
- scenario: Open the demo in a 375 px mobile viewport. The first two tracks alone require 500 px before gaps and the canvas column, so the panels extend offscreen instead of stacking within the available width. The panels' internal scrolling cannot contain overflow from the grid itself.
- evidence: read
- severity: medium
- size: line
- cause: fixed minimum tracks without a narrow layout
- confidence: sure

## The produce list changes selection on a secondary click
- where: apps/site/demos/UiInputDemo.tsx:61 (UiInputDemo)
- scenario: Select apple, then right-click celery to open the browser context menu. The pointerdown handler immediately highlights celery and updates aria-selected and aria-activedescendant. Opening the context menu should leave the selection alone.
- evidence: read
- severity: low
- size: line
- cause: selection on unfiltered pointerdown
- confidence: sure

## Clearing the label leaves a phantom label and gap in the measurement
- where: apps/site/demos/UiLogicDemo.tsx:56 (UiLogicDemo)
- scenario: Leave the leading icon enabled and erase Export. The DOM Button omits its empty string child from its face, while the measured face still supplies a defined label. buttonParts adds a label with zero text width and measureButton still adds a gap beside it. The drawing and reported width should describe the same icon-only content as the adjacent DOM button.
- evidence: read
- severity: medium
- size: line
- cause: empty string modeled as a present label
- confidence: sure

## The button measurement controls extend past narrow site content
- where: apps/site/demos/UiLogicDemo.module.css:5 (.demo)
- scenario: Open the demo in a 375 px viewport. The demo is fixed at 560 px and places all four controls in one flex row without wrapping, so using the size and checkbox controls can require scrolling sideways. The form should fit the available width and wrap its controls.
- evidence: read
- severity: medium
- size: function
- cause: fixed width and nonwrapping controls
- confidence: sure

## Pausing the color cycle jumps to the original palette
- where: apps/site/demos/VertexColorAnimationDemo.tsx:59 (VertexColorAnimationDemo)
- scenario: Wait until the top wave's colors have rotated, then press pause cycle. The effect cleanup cancels the override, exposing the original rainbow, and enabling it again computes phase from painter time without preserving the paused phase. A pause control should hold the visible palette and resume from it.
- evidence: read
- severity: medium
- size: design
- cause: cancellation used as pause for a time-based override
- confidence: sure

## Files read

apps/site/demos/TimelineDemo.tsx
apps/site/demos/TimelineFramesDemo.tsx
apps/site/demos/ToolReflectionDemo.module.css
apps/site/demos/ToolReflectionDemo.tsx
apps/site/demos/TransformDemo.tsx
apps/site/demos/TrialClockDemo.module.css
apps/site/demos/TrialClockDemo.tsx
apps/site/demos/TugLabDemo.tsx
apps/site/demos/TweenLabDemo.tsx
apps/site/demos/UiInputDemo.module.css
apps/site/demos/UiInputDemo.tsx
apps/site/demos/UiLogicDemo.module.css
apps/site/demos/UiLogicDemo.tsx
apps/site/demos/VertexColorAnimationDemo.tsx

<!-- done: 5 findings, files read: 14 -->
