## A binding's `minSize` turns a polygon or star drawn without a `rotation` param
- where: packages/editing/src/actions/insert/shape.ts:69 (insertBox → reachMinimum), read by packages/editing/src/actions/insert/extras.ts:28 (buildExtras, polygon/star dragAngle)
- scenario: polygon tool binding with `minSize: { width: 20, height: 20 }` and no `rotation`. The user drags straight right 100px (dy = 0). `reachMinimum` handles each axis on its own, so it pushes `current.y` out to `start.y + 20` (corner mode) or `+ 10` (center mode), even though the drag already makes a shape wider than the minimum. `buildExtras` then works out the first vertex's angle from the moved `current`, so the polygon comes out turned atan2(20, 100) ≈ 11.3° (corner) or ≈ 5.7° (center) instead of 0°. The same happens to any drag whose short axis is under the minimum: a 100×3 drag turns to 11.3° where 1.7° was drawn. In center mode the radius `hypot(dx, dy)` also grows from the moved point. Expected: the minimum changes the extent only, and the rotation follows the direction the pointer actually went.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/shape.ts, packages/editing/src/actions/insert/extras.ts
- size: function
- cause: minimum applied to the drag vector that the rotation also reads
- confidence: likely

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

<!-- done: 1 findings, files read: 14 -->
