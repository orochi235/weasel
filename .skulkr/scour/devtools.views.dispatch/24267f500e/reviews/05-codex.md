## Clear drops inputs that happen after Clear
- where: packages/devtools/src/views/DispatchView.tsx:63 (DispatchView)
- scenario: With existing rows visible, click Clear while a get-trace request is in transit to the page, then use the canvas before the page services that request. Its response contains the new inputs, but the Clear generation check discards the whole batch. The follower has already advanced its cursor, so later polls cannot recover those inputs. Records generated after Clear should still appear.
- evidence: read
- severity: medium
- fix: packages/devtools/src/trace.ts
- size: design
- cause: Clear uses request start as the cutoff for a later page snapshot
- confidence: sure

## Ranked and dropped rows lose the identity of the binding's owner
- where: packages/devtools/src/views/FallthroughDiagram.tsx:165 (RankedStage), packages/devtools/src/views/FallthroughDiagram.tsx:138 (FilterBand)
- scenario: Register two ambient contributions with the same route and action, with different binding params. The Matched table names both owners in matcher order, while the Ranked table removes the owner and can reorder the entries, for example when one binding names the current view. The user can see which row fired but cannot tell which contribution supplied it. The dropped rows likewise erase ownership when giving the filter decision.
- evidence: read
- severity: medium
- size: function
- cause: action and route are used as display identity after matching
- confidence: sure

## Decision path shows only the first action for a broadcast hover
- where: packages/devtools/src/views/DecisionPath.tsx:14 (DecisionPath)
- scenario: Pass a hover explanation such as the two-would-fire record produced in routing's verdicts.test.ts. The powerline shows the first owner and action as the route the input took and omits the second action even though both would run. The fallthrough diagram shows both.
- evidence: read
- severity: low
- size: function
- cause: first-match lookup over a broadcast walk
- confidence: sure

## A queued frame poll still runs after FPS is disabled
- where: packages/devtools/src/views/FrameView.tsx:44 (FrameView)
- scenario: While FPS is on, delay a get-frame response long enough for another poll to queue. Turn FPS off and let the state poll observe the change before releasing the delayed response. The queued callback still issues another get-frame request because stopping usePoll does not cancel coalesced work and the callback never checks whether FPS is still on. The same request can be sent after leaving the tab.
- evidence: read
- severity: low
- size: function
- cause: queued request has no enabled or lifecycle guard
- confidence: sure

## The previous FPS run can flash after a quick off-on cycle
- where: packages/devtools/src/views/FrameView.tsx:40 (FrameView)
- scenario: With a frame displayed, switch FPS off and back on between get-state snapshots. If the snapshots both report FPS on, the span never changes and the old paint remains visible until the next frame reply. The UI already tracks both switch presses through the optimistic overlay state, but the displayed frame is invalidated only by the sampled page state.
- evidence: read
- severity: low
- size: function
- cause: measurement span tracks the sampled state only
- confidence: sure

## Wide fallthrough stages cannot be scrolled by keyboard in Safari
- where: packages/devtools/src/views/FallthroughDiagram.module.css:30 (.stage), packages/devtools/src/views/FallthroughDiagram.tsx:101 (Stage)
- scenario: In a narrow Safari window, open the Ranked stage of the supplied escape or drag story and navigate by keyboard. The nonwrapping columns overflow inside the stage, which has no focusable descendants and no tab stop of its own. Keyboard scrolling cannot reach the columns offscreen in browsers that require an explicit tab stop on scroll containers.
- evidence: read
- severity: low
- size: line
- cause: horizontal scroll region has no keyboard focus target
- confidence: likely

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
