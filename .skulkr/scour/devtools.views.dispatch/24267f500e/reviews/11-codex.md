## The dispatch detail hides why an open keymap handled Escape without a binding
- where: packages/devtools/src/views/FallthroughDiagram.tsx:271 (FallthroughDiagram)
- scenario: Open a cascading keymap that binds 2 and press Escape, as in dispatcher.keymapTrace.test.ts. Escape closes it with `skipped: 'keymap'` and no matched bindings. The detail only says “Nothing matched this input,” because the empty-match branch bypasses the stage that explains how the keymap settled it. The handled record should show the recorded reason even when the match list is empty.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: skipped-walk explanation gated on a nonempty match list
- confidence: sure

## The Frame tab can show frame timings while its fps switch is off
- where: packages/devtools/src/views/FrameView.tsx:55 (FrameView)
- scenario: Start with fps on, then switch it off over a delayed panel connection. The optimistic switch goes off and the run changes, but polling and rendering still use the previous page snapshot's true value. A poll started during this window is stamped with the new run and accepted, so old timings can reappear under the off switch while the panel awaits the updated snapshot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: poll and display ignore the current switch intent
- confidence: sure

## The Claim Dropped story displays the wrong target specificity for its winning binding
- where: packages/devtools/src/views/FallthroughDiagram.fixtures.ts:78 (portsConnect)
- scenario: Open Claim Dropped and inspect the ranked ports.connect row. The tuple starts with 1, the rank of a body or predicate target, even though the displayed binding targets affordance:layer:diagram-ports. The real specificity function returns target rank 4 for this binding.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixture tuple drifted from affordance specificity
- confidence: sure

## The Bare Drag Select story drops the modifier options from its binding routes
- where: packages/devtools/src/views/FallthroughDiagram.fixtures.ts:31 (selectAreaSelect, ambientAreaSelect, dragPan)
- scenario: Open Bare Drag Select to inspect the three routes from the select tool and the two named contributions. Both marquee specs allow optional Shift, and createDragPanContribution uses ANY_MODS. All three story routes omit the modifiers, displaying routes that require an unmodified press even though these real bindings can match modified drags.
- evidence: read
- severity: low
- fix:
- size: line
- cause: handwritten routes omit the source specs' modifiers
- confidence: sure

## The decision path drops modifiers from the input it summarizes
- where: packages/devtools/src/views/DecisionPath.tsx:9 (inputText)
- scenario: Expand the Shift+Space record represented by nothingMatched. The decision path's input badge says “key Space,” the same badge as for bare Space, even where bare Space would dispatch a different action. The input badge should preserve the modifier state available in the record.
- evidence: read
- severity: low
- fix:
- size: function
- cause: input label reads only event kind and key
- confidence: sure

## A fresh frame request can redisplay timings from before fps was turned off
- where: packages/devtools/src/views/FrameView.tsx:62 (FrameView)
- scenario: Measure a paint, collapse the canvas to zero size, then switch fps off and back on while the canvas stays collapsed. The paint path returns before beginFrame at zero size, so the still-live debug sink keeps the old timings. The first get-frame request of the new polling run returns those timings and the view accepts them as current. It should show that nothing has been measured in the new fps run.
- evidence: read
- severity: medium
- fix: packages/core/src/debug/useDebugSink.ts, packages/core/src/debug/createDebugSink.ts
- size: function
- cause: measurement lifetime follows the next paint instead of the fps flag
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

<!-- done: 6 findings, files read: 13 -->
