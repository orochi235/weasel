## Lanes tests label clearance using different typography from the rendered scene
- where: packages/diagram/src/effect/lanesRoutes.ts:276 (routeWires)
- scenario: A caller sets a larger label font with the lanes theme. The routing pass measures the decision label at the diagram default size and accepts a position beside a stage. The final scene uses the themed size and the wider label overlaps that stage.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanes.ts
- size: function
- cause: measurement scene drops the theme
- confidence: sure

## Unrelated cluster boxes are missing from label keep-outs
- where: packages/diagram/src/effect/lanesRoutes.ts:297 (routeWires)
- scenario: A wire passes around an unrelated cluster and its label fits between the cluster boundary and its nearest member. The label can be placed across the cluster border or title even when a candidate outside it is available. Cluster bounds are used for the wire course but omitted from both label placement attempts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: label obstacles omit cluster bounds
- confidence: sure

## A collapsed rack skip attaches to an unrelated port type
- where: packages/diagram/src/effect/rack.ts:171 (portsOf)
- scenario: A skip lands on the mask input of a compositor whose main output is image. The generated skip inlet declares itself image because its type is taken from the target's main output, even though the collapsed branch terminates at its mask input.
- evidence: read
- severity: low
- fix:
- size: function
- cause: synthetic port type inferred from the main chain
- confidence: sure

## A box can be placed offscreen when an exact-fit gap is visible
- where: packages/diagram/src/effect/place.ts:27 (freeSpot)
- scenario: With a 400 by 108 view and a new 100 by 60 box, place existing boxes from x=24 to 81 and x=229 to 376 spanning the available height. The only legal x is 105, with 24 units of clearance on either side. The scan tries x=104 and x=112 and falls back to x=400 despite the visible gap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed-step placement misses legal intervals
- confidence: sure

## Route validity ignores the alternate port sites used by the rendered wire
- where: packages/diagram/src/effect/lookRoutes.ts:60 (wireEnds)
- scenario: In lanes, a decision output has one primary site and alternate sites. A hand-routed wire leaves from an alternate site. If the look moves an obstacle and the automatic route switches sites while the stages stay put, wireEnds still reports the same primary anchor and the saved route passes the endpoint check. Also, the saved endpoint originally records the primary anchor even when the wire actually leaves from an alternate site.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: primary port lookup bypasses route endpoint resolution
- confidence: sure

## The main-chain walk can overflow the stack on a long linear pipeline
- where: packages/diagram/src/effect/mainChain.ts:33 (mainChain)
- scenario: Generate a pipeline with 15,000 stages wired in one sequence. Opening it in rack or lanes recurses once per stage before the first result can be memoized and can throw a RangeError on ordinary JavaScript engine stacks. The walk budget only controls whether completed paths are cached and cannot limit recursion depth.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive traversal uses the JavaScript call stack
- confidence: likely

## Files read

packages/diagram/src/effect/lanesFixture.ts
packages/diagram/src/effect/lanesRoutes.ts
packages/diagram/src/effect/lookRoutes.ts
packages/diagram/src/effect/looks.ts
packages/diagram/src/effect/mainChain.ts
packages/diagram/src/effect/nodeGraph.ts
packages/diagram/src/effect/place.ts
packages/diagram/src/effect/rack.ts

<!-- done: 6 findings, files read: 8 -->
