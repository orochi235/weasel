## A failed Clear from the previous root can show an error on the current root
- where: packages/devtools/src/views/DispatchView.tsx:101 (DispatchView)
- scenario: Clear records on a slow root, then select another root before the tail request rejects. The rejection sets the shared error state on the new root, where it appears until a successful poll. The error belongs to the original root.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: unguarded asynchronous Clear rejection
- confidence: sure

## Coordinate records can survive a toggle-off while a read waits for Clear
- where: packages/devtools/src/views/DispatchView.tsx:74 (DispatchView)
- scenario: A poll receives coordinate records while a Clear boundary is still pending, such as when an earlier poll and its concurrent Clear reply arrive in separate tasks. Turn coords off while the poll waits. The poll can append its already-delivered coordinate slice after the toggle emptied the table if Clear fails. Turning coords on then reads those same records from the ring again, producing duplicates. The old polling result should be discarded across the toggle.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: coordinate run checked before awaiting the Clear boundary
- confidence: likely

## Closing a keymap without a matching binding hides what handled Escape
- where: packages/devtools/src/views/FallthroughDiagram.tsx:271 (FallthroughDiagram)
- scenario: Open a keymap with only a binding for 2 and press Escape, as in dispatcher.keymapTrace.test.ts. The dispatcher closes the keymap and records a handled input with skipped set to keymap. The diagram only says nothing matched because the empty-match branch bypasses the skipped note. The summary path likewise shows zero ranked and handled without naming what took the input.
- evidence: read
- severity: medium
- fix: packages/devtools/src/views/DecisionPath.tsx
- size: function
- cause: handling reason hidden by the empty-candidate branch
- confidence: sure

## The bare-drag story omits Shift support from both marquee routes
- where: packages/devtools/src/views/FallthroughDiagram.fixtures.ts:33 (bareDragSelect)
- scenario: Compare the BareDragSelect story to a bare drag with the select tool and createAreaSelectContribution enabled, the setup the story names. Both actual bindings declare optional Shift, so route reflection includes it even when Shift is up. Neither fixture route shows it, making the displayed bindings look as if pressing Shift would suppress marquee selection.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: static route strings omit optional modifiers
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
