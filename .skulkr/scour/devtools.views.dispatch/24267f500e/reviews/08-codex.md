## A failed Clear can put the previous canvas's error on the new canvas
- where: packages/devtools/src/views/DispatchView.tsx:101 (clear)
- scenario: Click Clear on one canvas, switch roots or connections while its tail request is pending, and let that request reject. The rejection sets the current view's alert even though the new follower already reset its error state. The alert should describe the selected canvas.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: Clear rejection bypasses the follower lifetime guard
- confidence: sure

## A consumed key with no matching binding loses its explanation
- where: packages/devtools/src/views/FallthroughDiagram.tsx:271 (FallthroughDiagram)
- scenario: Open a keymap that binds only 2 and press Escape to close it, as in dispatcher.keymapTrace.test.ts. The trace has outcome handled, skipped keymap, and no matches. Expanding it shows “Nothing matched this input” and the decision path shows “0 ranked, none fired” next to “handled”. The keymap settlement reason carried in the record should be visible even when the matched list is empty.
- evidence: read
- severity: medium
- fix: packages/devtools/src/views/DecisionPath.tsx
- size: function
- cause: empty-match and empty-rank branches mask the skip reason
- confidence: sure

## The diagram describes an immediate action that passes as returning an empty handle
- where: packages/devtools/src/views/FallthroughDiagram.tsx:30 (walkLabel)
- scenario: Bind a key to an immediate action whose run returns 'pass', as in dispatcher.keymapTrace.test.ts. The dispatcher records the same empty-handle step used for a declined ongoing start. The diagram always prints “empty handle”, even though this action returns a pass and has no gesture handle. The displayed result should cover both meanings of the trace step.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: one label assumes ongoing invocation for a shared walk step
- confidence: sure

## The bare-drag example leaves Shift out of both marquee routes
- where: packages/devtools/src/views/FallthroughDiagram.fixtures.ts:31 (selectAreaSelect and ambientAreaSelect)
- scenario: Open the BareDragSelect story. It presents the select tool and createAreaSelectContribution routes as plain drag bindings. Both declarations use mods: { shift: 'optional' }, so they also match Shift+drag. The displayed routes should include the optional modifier while the example input remains a plain drag.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: hand-written routes omit the bindings' optional modifier
- confidence: sure

## Files read

packages/devtools/src/views/Bindings.tsx
packages/devtools/src/views/CoordTable.tsx
packages/devtools/src/views/DecisionPath.tsx
packages/devtools/src/views/DispatchView.module.css
packages/devtools/src/views/DispatchView.tsx
packages/devtools/src/views/FallthroughDiagram.fixtures.ts
packages/devtools/src/views/FallthroughDiagram.module.css
packages/devtools/src/views/FallthroughDiagram.stories.tsx
packages/devtools/src/views/FallthroughDiagram.tsx
packages/devtools/src/views/FrameView.module.css
packages/devtools/src/views/FrameView.tsx
packages/devtools/src/views/GestureRoute.module.css
packages/devtools/src/views/GestureRoute.stories.module.css

<!-- done: 4 findings, files read: 13 -->
