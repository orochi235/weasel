## A failed initial frame read leaves the insert half-started
- where: packages/editing/src/actions/insert/session.ts:203 (beginInsert)
- scenario: A drag binding resolves its params from a host resource that throws when unavailable, or the host's container lookup throws during the initial frame read. By then the press has cleared selection, opened snapping, and started the behaviors. The exception escapes before a handle exists, leaving selection cleared and the snap and behavior resources open. The failed press should cancel and settle the started behaviors, close snapping, and restore selection.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: initial frame capture lies outside the startup cleanup
- confidence: sure

## Behavior proposals omit the snap's exact endpoint landings
- where: packages/editing/src/actions/insert/frame.ts:30 (behaviorProposer)
- scenario: A host supplies a snap landing and an insert dep whose peek and commit use that exact endpoint, as the 3D insert's commit does. On a scene that calls peek to measure the stored extent, a move behavior receives bounds measured without that landing, while the overlay and commit receive it. A proposal for the same snapped endpoints should carry the same landing data.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: proposal shape construction drops endpoint metadata
- confidence: sure

## Landing previews use destination-layer coordinates as gesture coordinates
- where: packages/editing/src/actions/insert/lands.ts:35 (insertLanding)
- scenario: In a paged canvas with pasteboard off, draw a rectangle on one layer and hold Space to carry it onto a page on a different parallax layer. The default insert dep's peek returns a pose in the destination layer's world. The preview treats those coordinates as belonging to the original gesture layer and its plane wrapper projects them from there, so the rectangle visibly jumps when committed. Behavior bounds are also in the wrong coordinate system. The measured bounds should be mapped from the destination layer back into the gesture's plane before use.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/session.ts
- size: function
- cause: missing destination-to-gesture plane transform
- confidence: sure

## An endpoint newly snapped to a target can be overridden by a behavior
- where: packages/editing/src/actions/insert/frame.ts:71 (resizeFrame)
- scenario: Shift-draw a line whose initially constrained end misses a target. A behavior moves the start, and snapping about that new start now finds a target. A later behavior can still replace the end because the loop uses the held flag from the first snap. Once the new snap holds the end, later behavior answers should leave it there.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: resnap replaces the point without updating its held flag
- confidence: sure

## Returning to the original start drops the original end's snap landing
- where: packages/editing/src/actions/insert/frame.ts:71 (resizeFrame)
- scenario: With a Shift line, one move behavior shifts the start and a later one restores it. The shifted start causes an alternate snap, which replaces span snapping's last end outcome. The loop restores the original aimed point without restoring its outcome. A host snap that supplies distinct exact landings for the two projections loses the landing for the endpoint that is drawn and committed.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: original aimed point reused after its snap metadata was replaced
- confidence: sure

## Adjusting the last insert brings back the selection the draw cleared
- where: packages/editing/src/actions/insert/action.ts:164 (replay)
- scenario: Select a node, draw a polygon with the standard canvas, then change Sides in the last-operation panel. The keeper restores the pre-press selection before invoking replay. Replay calls commit directly, so clearedSelection sees a nonempty selection and supplies no selection change to the insert dep. The old node becomes selected after the adjustment even though the original insert cleared it.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/commit.ts, packages/editing/src/actions/insert/session.ts
- size: function
- cause: replay bypasses the press's selection handling
- confidence: sure

## A stationary release after repositioning can resize the shape
- where: packages/editing/src/actions/insert/action.ts:141 (onEnd)
- scenario: Draw a rectangle, hold Space, and carry it until its end is near a guide that does not hold its start. Release Space and then the mouse without moving it. The carried preview never snapped the end, but the final pass uses the current repositioning flag and re-snaps it in resize mode, changing the committed size. Ending at the carried pointer should preserve the carried extent.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/frame.ts, packages/editing/src/actions/insert/repositionAction.ts
- size: function
- cause: a release reinterprets the last carry as a resize
- confidence: sure

## Replaying an insert across parallax layers can move the node after a camera pan
- where: packages/editing/src/actions/insert/commit.ts:67 (commitInsert)
- scenario: Carry a polygon onto a page on a layer with different parallax from the layer where the press started. Release, pan the camera, then adjust Sides in the last-operation panel. Replay pins the destination parent but maps the original drag through the planes as they are after the pan, so the replacement polygon moves in the destination layer's coordinates. A shape adjustment should use the original landing transform and preserve its position on the page.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts, packages/editing/src/deps/insert.ts
- size: design
- cause: replay captures the parent but recomputes the inter-layer transform
- confidence: sure

## A rejected move leaves the behavior context reporting the rejected pointer
- where: packages/editing/src/actions/insert/frame.ts:202 (restoreFrame)
- scenario: In the refused-move sequence covered by insert.release.test.ts, accept a frame at (40, 30), refuse the frame at (60, 50), and release at (60, 50). The end behavior receives the accepted current point but still sees the rejected raw pointer and modifiers. A behavior choosing its release target from the pointer can commit at the rejected point while the insert geometry falls back to the accepted one.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/action.ts, packages/editing/src/actions/insert/session.ts
- size: function
- cause: rollback restores endpoints but leaves other behavior context fields mutated
- confidence: sure

## Files read

packages/editing/src/actions/insert/action.ts
packages/editing/src/actions/insert/commit.ts
packages/editing/src/actions/insert/extras.ts
packages/editing/src/actions/insert/frame.ts
packages/editing/src/actions/insert/geometry.ts
packages/editing/src/actions/insert/lands.ts
packages/editing/src/actions/insert/live.ts
packages/editing/src/actions/insert/params.ts
packages/editing/src/actions/insert/placeAction.ts
packages/editing/src/actions/insert/repositionAction.ts
packages/editing/src/actions/insert/rotateAction.ts
packages/editing/src/actions/insert/session.ts
packages/editing/src/actions/insert/shape.ts
packages/editing/src/actions/insert/style.ts

<!-- done: 9 findings, files read: 14 -->
