## solveIk's two-joint solve picks the bend by the elbow's side of the root→target line, not the input pose's bend, so a knee or elbow flips the other way
- where: packages/animator/src/rig/solveIk.ts:175 (solveIk, `bendSide`)
- scenario: no `pole`; upper arm along +y (elbow at (0,1)), forearm along +x (tip at (1,1)): the input bends counterclockwise, since the elbow is left of root→tip (cross((1,1),(0,1)) = 1 > 0). Target (-0.5, 1): `cross(dx, dy, mx - rx, my - ry)` = cross((-0.5,1),(0,1)) = -0.5, so `side = -1` and the solve takes the clockwise bend. The joint bends backward, against the doc's "Without it the chain keeps the bend the input pose has". The sign should come from the input chain itself, e.g. `cross(tx - rx, ty - ry, mx - rx, my - ry)` with the tip read before the solve. Measuring against the target line instead chooses whichever elbow is nearer, and that flips the bend whenever the target crosses the arm's line.
- evidence: read (worked the example by hand)
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts
- size: line
- cause: bend side measured against the target line, not the chain's own tip
- confidence: likely

## toSkinPolygon turns a rect into float32 coords with no origin, so a skinned rect far from the origin loses precision
- where: packages/animator/src/rig/skin.ts:44 (toSkinPolygon)
- scenario: a rect path at x = 300000.3 is skinned. `new Float32Array([x, y, …])` stores the absolute corners, and float32 at 262,144 and above sits on a 1/32 grid, so the corners snap before any joint moves them. `skinPath` then keeps `rest.origin`, which is undefined, so `coordsFrom(undefined, moved)` writes the skinned points back to absolute float32 too. `PolygonPath.origin` exists for exactly this case (packages/geom/src/path.ts:41–48). The rect's polygon should carry `origin: { x, y }`, with its corners measured from it.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/skin.ts
- size: function
- cause: no origin on the rect-to-polygon conversion
- confidence: sure

## Files read
packages/animator/src/rig/skeletonAxes.ts
packages/animator/src/rig/skeletonEdits.ts
packages/animator/src/rig/skin.ts
packages/animator/src/rig/solveIk.ts
packages/animator/src/rig/types.ts
packages/animator/src/rig/weightEdits.ts
packages/animator/src/slew.ts
packages/animator/src/stagger.ts
packages/animator/src/staggerTypes.ts
packages/animator/src/supervisor.ts
packages/animator/src/tableMoves.ts

<!-- done: 2 findings, files read: 11 -->
