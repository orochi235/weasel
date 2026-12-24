## The tool reflection grid overflows narrow demo panels
- where: apps/site/demos/ToolReflectionDemo.module.css:10 (.grid)
- scenario: Open the demo in a 480px-wide content area. The first two tracks alone require 500px before gaps and the canvas track, so the canvas and some of the report extend beyond the panel. The per-panel overflow rule only scrolls panel contents and cannot make all three panels fit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed grid track minima without a narrow layout
- confidence: sure

## The max-width slider does not constrain the DOM comparison button
- where: apps/site/demos/UiLogicDemo.tsx:87 (UiLogicDemo)
- scenario: Leave the label as Export and lower max width to 40 px. The SVG and readout use the 40 px constraint and reduce the label allocation, but the DOM button still has room for its natural width in the comparison row. The two representations receive different width constraints.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: maxWidth passed only to measureButton
- confidence: sure

## The UI Logic demo extends beyond narrow content panels
- where: apps/site/demos/UiLogicDemo.module.css:5 (.demo)
- scenario: Open the demo in a 375px-wide content area. The fixed 560px container keeps the slider and control row wider than the panel, so accessing controls at the right requires horizontal scrolling or depends on the outer panel's overflow behavior.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed container width and single-line controls
- confidence: sure

## Pausing the vertex color cycle restores the original rainbow
- where: apps/site/demos/VertexColorAnimationDemo.tsx:59 (VertexColorAnimationDemo)
- scenario: Click pause cycle when the first wave shows visibly shifted colors. Effect cleanup calls cancel, which clears the override and exposes the original rainbow. Clicking cycle again computes phase from painter time, so the control neither freezes nor resumes the displayed arrangement.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: pause control wired to override cancellation
- confidence: sure

## Modified navigation keystrokes are consumed by the produce list
- where: apps/site/demos/UiInputDemo.tsx:25 (onKeyDown)
- scenario: On a keyboard with Home and End, focus the list and press Ctrl+End to reach the bottom of the document. The list moves its active option and prevents the browser action because rovingKey is called before the modifier guard and sees only End.
- evidence: read
- severity: low
- fix:
- size: line
- cause: modifier guard runs after roving dispatch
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
