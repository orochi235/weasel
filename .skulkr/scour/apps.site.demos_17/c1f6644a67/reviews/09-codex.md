## Route reflection requires desktop-width space even on narrow screens
- where: apps/site/demos/ToolReflectionDemo.module.css:10 (.grid)
- scenario: Open the demo in a 390px-wide viewport → the first two tracks alone require 500px before gaps or the canvas track, pushing the canvas outside the visible layout. The panels should reflow so each fits the demo column.
- evidence: read
- severity: medium
- size: line
- cause: unconditional three-column grid with fixed track minimums
- confidence: sure

## Secondary mouse presses change the active produce option
- where: apps/site/demos/UiInputDemo.tsx:61 (UiInputDemo)
- scenario: Highlight apple and right-click carrot to open the browser context menu → carrot immediately becomes selected. Opening a context menu should preserve the active option. A touch press that becomes a scroll also selects before the gesture is resolved.
- evidence: read
- severity: low
- size: line
- cause: unconditional selection on pointer down
- confidence: sure

## The measurement demo exceeds narrow content widths
- where: apps/site/demos/UiLogicDemo.module.css:5 (.demo)
- scenario: Open the demo in a 390px viewport → the 560px container and its nonwrapping controls extend past the visible column, making the size and loading controls require horizontal scrolling. The controls should fit or wrap within the available width.
- evidence: read
- severity: medium
- size: function
- cause: fixed container width and nonwrapping flex rows
- confidence: sure

## Pause cycle resets the wave to its original colors
- where: apps/site/demos/VertexColorAnimationDemo.tsx:96 (VertexColorAnimationDemo)
- scenario: Click pause cycle halfway through a rotation → effect cleanup cancels the cycle and removes its color override, revealing the original rainbow. Turning the cycle back on samples the current painter time. A pause control should hold the visible colors and continue from that position, or the control should be labeled as stopping and starting the effect.
- evidence: read
- severity: low
- size: line
- cause: cancel and reinstall presented as pause
- confidence: sure

## An earlier color run commits a later run's destination
- where: apps/site/demos/VertexColorAnimationDemo.tsx:75 (nextColors)
- scenario: Start the 800ms tween to red and click again 400ms later to return to rainbow → the first completion callback writes rainbow into the scene while the second run is still in progress. The same sequence works with stagger. The callback should only commit the colors for the run that completed, or defer the scene write until the latest run finishes.
- evidence: read
- severity: low
- size: line
- cause: completion reads mutable latest destination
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
