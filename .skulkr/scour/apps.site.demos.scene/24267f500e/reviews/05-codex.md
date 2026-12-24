## A second touch replaces the session that unmount cancels
- where: apps/site/demos/RoutingDemo.tsx:326 (onPointerDown)
- scenario: Hold one finger on the surface and press with another. Both presses open document-level sessions, but the ref now holds only the second. Unmount while both are held and capture did not take. The first session stays registered and can still route a move or release against the unmounted demo. Teardown should cancel all sessions the demo owns.
- evidence: read
- severity: medium
- fix: apps/site/demos/RoutingDemo.tsx
- size: function
- cause: single cleanup ref overwritten by a different pointer
- confidence: sure

## A small edge-crossing click routes using one box and acts on another
- where: apps/site/demos/RoutingDemo.tsx:347 (onPointerDown)
- scenario: Press just inside selected A's edge and release just outside without crossing the drag threshold. The press's selected-body target makes the trace report that Recolor fired, but Recolor re-hit-tests the release and changes nothing. With two abutting boxes the same mismatch can recolor the neighboring box. The target used for routing and the box acted on should agree.
- evidence: read
- severity: medium
- fix: apps/site/demos/RoutingDemo.tsx
- size: function
- cause: press-time target paired with release-time hit test
- confidence: sure

## Canceling a move leaves the selection changed
- where: apps/site/demos/RoutingDemo.tsx:160 (makeActions, move)
- scenario: Select A, begin dragging unselected B, and press Escape before releasing. The pointer session cancels and B moves back, but B remains selected because start replaced the selection and cancel only restores positions. Backing out of the move should restore the selection it changed.
- evidence: read
- severity: low
- fix: apps/site/demos/RoutingDemo.tsx
- size: function
- cause: cancellation rolls back positions only
- confidence: sure

## A release beyond the drag threshold can be routed as a click
- where: apps/site/demos/RoutingDemo.tsx:341 (onPointerDown)
- scenario: Press a box and release beyond the drag threshold before a move sample crosses it. The release reports enough travel for a drag, but only onMove can set dragging, so the demo emits a click and never moves the box. The final sample should count toward the same threshold.
- evidence: read
- severity: low
- fix: apps/site/demos/RoutingDemo.tsx
- size: function
- cause: threshold tested only on move samples
- confidence: sure

## Files read

apps/site/demos/RoutingDemo.tsx
apps/site/demos/RulersDemo.tsx
apps/site/demos/SandLabDemo.tsx
apps/site/demos/ScaleDemo.module.css
apps/site/demos/ScaleDemo.tsx

<!-- done: 4 findings, files read: 5 -->
