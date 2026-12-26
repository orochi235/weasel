## Undo during a box drag leaves the drag able to overwrite the restored state
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:80 (BoxHandle)
- scenario: Drag a box with one pointer, tap Undo with another, then lift the dragging pointer without moving it again. Undo restores the starting box and changes the history version, but release still writes the saved draft position. The box jumps back to the undone position and the settling write becomes a new undo step. The active drag should no longer write after Undo has restored the trial.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx, packages/labkit/src/trial/useStateWrites.ts
- size: design
- cause: drag lifetime outlasts history restoration
- confidence: sure

## Touching aligned boxes produce an elbow that doubles back inside the destination
- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:186 (route)
- scenario: With the default elbow and auto levers, bring the second box to (150, 60) alongside the first at (40, 60). Both anchors are (150, 92). The default 24-unit stand-off sends the first leg through the destination, all detours fail clearance, and the fallback draws back over that leg for a displayed length of 48. The coincident endpoints should need no connecting length or traversal through either box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/34-lab-pages/route.ts
- size: function
- cause: coincident anchors use the nonzero stand-off
- confidence: sure

## A rounded elbow detour can cut through a box that its sharp legs clear
- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:199 (route)
- scenario: Keep the first box at (40, 60), drag the second to (154, 60), choose Left, leave Stub on Auto, and set Corner radius to 40. The selected detour goes over both boxes at y=36 and descends between them at x=152. The 40-unit round into that descent moves the path left of x=150 around y=61, inside the first box. The rendered elbow should preserve clearance, by limiting the rounding or choosing a different detour.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/34-lab-pages/route.ts
- size: design
- cause: clearance checks precede rounding
- confidence: sure

## Moving the trial on screen during a drag offsets the box from its pointer
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:57 (BoxHandle)
- scenario: Hold a box with a touch pointer, scroll the containing guide with a second touch outside the embed, and then move the first pointer. The trial has a new client-space origin, but the drag still unprojects against the origin captured at press. The box slips by the scroll displacement on screen instead of keeping the grabbed point under the pointer.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx
- size: function
- cause: client-space origin captured for the whole drag
- confidence: likely

## Files read

apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx
apps/guide-stoat/src/steps/34-lab-pages/RouteLength.tsx
apps/guide-stoat/src/steps/34-lab-pages/RoutingLab.css
apps/guide-stoat/src/steps/34-lab-pages/RoutingLab.tsx
apps/guide-stoat/src/steps/34-lab-pages/config.ts
apps/guide-stoat/src/steps/34-lab-pages/layers.ts
apps/guide-stoat/src/steps/34-lab-pages/pages.ts
apps/guide-stoat/src/steps/34-lab-pages/route.ts
apps/guide-stoat/src/steps/34-lab-pages/routeInstrument.tsx
apps/guide-stoat/src/steps/34-lab-pages/routeMarks.ts
apps/guide-stoat/src/steps/34-lab-pages/routingScene.ts
apps/guide-stoat/src/steps/34-lab-pages/sceneInstrument.tsx

<!-- done: 4 findings, files read: 12 -->
