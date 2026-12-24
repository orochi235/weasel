## Tool Reflection panels overflow narrow viewports
- where: apps/site/demos/ToolReflectionDemo.module.css:10 (.grid)
- scenario: Open Tool Reflection on a 390px-wide phone. The registry and conflicts tracks alone require 500px before gaps and the canvas column, pushing panels offscreen. The demo should keep all three panels reachable within the viewport.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: fixed grid track minimums without narrow layout
- confidence: sure

## Pausing the vertex color cycle resets its displayed colors
- where: apps/site/demos/VertexColorAnimationDemo.tsx:59 (VertexColorAnimationDemo)
- scenario: Let the top wave run until its colors have visibly shifted, then click “pause cycle.” The cleanup removes the override, so the next paint uses the original rainbow. Clicking “cycle” again samples the painter's current time, so it need not resume at the phase where it stopped.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: removal used as pause
- confidence: sure

## The UI Logic controls and drawing overflow narrow viewports
- where: apps/site/demos/UiLogicDemo.module.css:5 (.demo)
- scenario: Open the demo on a 390px-wide phone and increase max width to 240 with a long label. The wrapper is fixed at 560px, its controls cannot wrap, and the drawing can reach 512px wide. The demo should fit the available content width so the controls and drawing remain usable together.
- evidence: read
- severity: medium
- fix: apps/site/demos/UiLogicDemo.tsx
- size: design
- cause: fixed wrapper and drawing dimensions
- confidence: sure

## Modified navigation keys are consumed as list navigation
- where: apps/site/demos/UiInputDemo.tsx:26 (onKeyDown)
- scenario: On Windows or Linux, tab into the produce list and press Ctrl+Home to go to the top of the page. The handler passes only Home to rovingKey, moves the highlight to apple, and cancels the browser command. The list should leave the modified shortcut available.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: modifier filtering occurs after roving navigation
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
<!-- done: 4 findings, files read: 14 -->
