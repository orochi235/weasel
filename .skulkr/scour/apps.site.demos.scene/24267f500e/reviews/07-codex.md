## Click routing and click actions can target different boxes
- where: apps/site/demos/RoutingDemo.tsx:347 (onPointerDown)
- scenario: Press just inside a box edge and release a pixel outside without crossing the drag threshold. The trace reports that Select or Recolor fired on the pressed box, but the invoker looks up the release point and changes nothing. At an overlapping edge it can instead change the box that the winning binding never matched.
- evidence: read
- severity: medium
- size: line
- cause: press hit facts paired with a release hit lookup
- confidence: sure

## A second touch replaces the only session tracked for teardown
- where: apps/site/demos/RoutingDemo.tsx:326 (onPointerDown)
- scenario: Keep a finger down while dragging and press with a second finger. Each touch has button zero and a distinct pointer ID, so both sessions open. Unmounting with both touches held cancels only the second session. The first can retain its document listeners and callbacks until it ends independently.
- evidence: read
- severity: medium
- size: function
- cause: one cleanup slot for multiple live pointers
- confidence: sure

## A drag whose first far sample is the release routes as a click
- where: apps/site/demos/RoutingDemo.tsx:341 (onPointerDown)
- scenario: On a quick press and swipe, the browser delivers the first sample beyond the drag threshold as pointerup. The demo has only checked the threshold in pointermove, so it traces a click and never starts the move, marquee, or pan. The routing package's threshold-drag helper also checks the real release before deciding.
- evidence: read
- severity: medium
- size: function
- cause: threshold checked only on move
- confidence: sure

## A recovered release can generate a click at an unrelated point
- where: apps/site/demos/RoutingDemo.tsx:326 (onPointerDown)
- scenario: On the supported capture-failure path, press a selected box and release outside the document before a drag starts. Return with the button up. The pointer session ends at that first move by default, and the demo routes a Recolor click using the original box's binding facts even though it never received a release. The routing package's threshold-drag helper cancels a missed release before activation.
- evidence: read
- severity: low
- size: line
- cause: default missed-release recovery used for pending clicks
- confidence: sure

## Reset leaves Sand outside its opening path-edit mode
- where: apps/site/demos/SandLabDemo.tsx:99 (BrushTrial)
- scenario: Follow the demo hint to leave path edit with Escape, then reset the trial. The seed paths return, but the existing mode machine is left in normal mode. The trial canvas only reopens a path on reset when given an opening, and the hook's initial ID is applied at mount. The restored scribble should be ready to brush as it was when the trial opened.
- evidence: read
- severity: medium
- size: line
- cause: mount-only path opening omitted from trial reset configuration
- confidence: sure

## Files read

apps/site/demos/RoutingDemo.tsx
apps/site/demos/RulersDemo.tsx
apps/site/demos/SandLabDemo.tsx
apps/site/demos/ScaleDemo.module.css
apps/site/demos/ScaleDemo.tsx

<!-- done: 5 findings, files read: 5 -->
