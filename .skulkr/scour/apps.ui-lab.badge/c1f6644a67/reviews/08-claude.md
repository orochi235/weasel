## Scrolling a weight over a dot writes one undo step per notch, not one per burst
- where: apps/ui-lab/src/badge/compose/splineActions.ts:160 (splineEditorActions, weigh.run)
- scenario: scroll five notches over an anchor dot to take its weight from 1.0 to 1.5 → `now.commit` runs on each notch, and `commit` maps to SplineRow's `write` (`setValue`), so the lab history gets five steps and Undo has to be pressed five times. The lab rule makes a burst of edits to one control (a slider drag, typing) one undo step; the wheel should draft through `draft` and settle once when the burst ends (or after an idle gap), as the dot drag already does.
- evidence: read (splineActions.ts weigh; SplineRow.tsx:26,48 maps commit → setValue, draft → drafts.setValue)
- severity: medium
- fix: apps/ui-lab/src/badge/compose/splineActions.ts, apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx
- size: function
- cause: wheel commits each notch instead of drafting a burst
- confidence: likely

## A Firefox mouse-wheel notch moves an anchor's weight only every other notch
- where: apps/ui-lab/src/badge/compose/splineGeometry.ts:99 (WHEEL_NOTCH / wheelWeight)
- scenario: the dispatcher hands `deltaY` over in pixels, converting Firefox's line-mode notch (3 lines) to 48 px (useGestureDispatcher.listeners.test.tsx:192–195). `WHEEL_NOTCH = 100` assumes Chrome's 100 px notch, so in Firefox one notch yields `trunc(48/100) = 0` and only carries; the weight changes on the 3rd notch, then every ~2 notches. The doc says "a tenth per notch". Should count a notch in a way that holds for both (e.g. a smaller notch size, or one step per event with sign when |deltaY| reaches a line's worth).
- evidence: read
- severity: low
- size: line
- cause: notch size hard-wired to Chrome's pixel delta
- confidence: likely

## Canceling a dot drag commits the original anchor as a new edit
- where: apps/ui-lab/src/badge/compose/splineActions.ts:98 (move.onEnd)
- scenario: drag an anchor, press Escape (how !== 'commit') → `live.commit(idx, original)` goes through SplineRow's `write` → `setValue(withAnchor(bag, idx, original))`, a fresh params object; the lab records an undo step that changes nothing, while the drafted values are settled by a write rather than discarded. A cancel should drop the drafts (or restore without pushing history) rather than commit.
- evidence: read (SplineRow.tsx:48)
- severity: low
- fix: apps/ui-lab/src/badge/compose/splineActions.ts, apps/ui-lab/src/badge/compose/SplineRow.tsx
- size: function
- cause: cancel routed through commit
- confidence: likely

## Files read
apps/ui-lab/src/badge/compose/splineActions.ts
apps/ui-lab/src/badge/compose/splineAnchors.ts
apps/ui-lab/src/badge/compose/splineGeometry.ts
apps/ui-lab/src/badge/effectParams.ts
apps/ui-lab/src/badge/effects.ts
apps/ui-lab/src/badge/octants/Octants.module.css
apps/ui-lab/src/badge/octants/OctantsInstrument.tsx
apps/ui-lab/src/badge/params.ts
apps/ui-lab/src/badge/shapeParams.ts
apps/ui-lab/src/badge/shapes/Shapes.module.css
apps/ui-lab/src/badge/shapes/ShapesInstrument.tsx
apps/ui-lab/src/badge/shapes/shapesConfig.ts
apps/ui-lab/src/labTestSetup.ts
apps/ui-lab/src/main.tsx
apps/ui-lab/vite.config.ts

<!-- done: 3 findings, files read: 15 -->
