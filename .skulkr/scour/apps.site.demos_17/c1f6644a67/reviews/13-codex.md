## The route table omits action-owned bindings that the conflict scan considers
- where: apps/site/demos/ToolReflectionDemo.tsx:40 (ToolReflectionDemoInner)
- scenario: Open the demo and look for action-owned routes such as the canvas's Undo shortcut. The conflict scan expands registered actions into binding contributions, but the route table flattens only registry and ambient tools. The two panels therefore inspect different route sets, and action-owned routes have no row to inspect.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: different contributor lists for the reflection calls
- confidence: sure

## Clearing the button label leaves a phantom label in the measurement
- where: apps/site/demos/UiLogicDemo.tsx:56 (UiLogicDemo)
- scenario: Clear the label input with the leading icon enabled and leave max width at its default. The DOM Button drops the empty label, while measureButton receives an explicit empty string and still reserves an icon-to-label gap and a label rectangle. The unconstrained preview and button should display the same parts and width.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: empty label passed as a present part
- confidence: sure

## Modified Home is consumed as an ordinary list navigation key
- where: apps/site/demos/UiInputDemo.tsx:26 (onKeyDown)
- scenario: Focus the produce list, move to celery, then press Alt+Home in a browser that dispatches the shortcut to the page. The list jumps to apple and prevents the default action. The list should leave the modified browser shortcut alone, as it already does for modified printable keys.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: modifier guard runs after roving navigation
- confidence: sure

## Pausing the color cycle snaps the stroke back to its original colors
- where: apps/site/demos/VertexColorAnimationDemo.tsx:59 (VertexColorAnimationDemo)
- scenario: Click “pause cycle” while the top stroke is between its starting and completed rotations. Cancel removes the animated override and exposes the fixed starting rainbow. Turning the cycle on again computes its phase from the painter's current time, so it does not continue from the point where the reader paused.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: cancel and reinstall used for pause and resume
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
