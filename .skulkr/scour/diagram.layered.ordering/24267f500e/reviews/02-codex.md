## A movable cluster spanning two ranks can cause a feasible pin to be rejected
- where: packages/diagram/src/layered/across.ts:103 (settleLevel)
- scenario: With gap 20, hold two 80-wide nodes in the first rank at x=0 and x=120, and give an unpinned column spanning that rank and the next preferred bounds x=60 to x=140. The forward squeeze sends the column to x=100 and the backward squeeze pulls it to x=20, where it overlaps the first pin. The fallback excludes tall columns and rejects the pin, although translating the whole column to x=220 clears both ranks when its other rank is empty of outsiders.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fallback can jump only items confined to one rank
- confidence: sure

## A wide edge label can trigger an outward swap while its wire is inside the drawing
- where: packages/diagram/src/layered/inward.ts:67 (turnOutward)
- scenario: On the high side of a down layout, let the real drawing end at x=200 and a trailing label placeholder occupy x=170 through x=280 with its positive-offset wire at x=180. With an unpinned, unclustered node immediately before the placeholder and no shared hop neighbor, the code moves that node beyond the entire label. The wire already lies inside the real drawing, so the swap needlessly changes the rank order and can introduce a crossing.
- evidence: read
- severity: low
- fix: packages/diagram/src/layered/plan.ts
- size: function
- cause: compares the label placeholder's outer edge instead of its wire coordinate
- confidence: sure

## A previous layout's port assignments can cause a spurious side-by-side detour
- where: packages/diagram/src/layered/level.ts:71 (levelRoutes)
- scenario: Pin two 30-high nodes side by side with their tops at y=0 in a down layout, and put a short obstacle entirely within the horizontal gap at y=24 through y=28. With default ports and a fresh edge, the center-to-center test at y=15 clears it. With the same geometry after a prior vertical layout assigned south and north ports, buildGraph forwards those port names and the test spans y=0 through y=30, generating a detour even though the new facing ports would both be at y=15 and clear the obstacle.
- evidence: read
- severity: medium
- fix: packages/diagram/src/graph.ts
- size: function
- cause: tests old layout-owned ports as if they were authored endpoints
- confidence: sure

## Files read

packages/diagram/src/layered/across.ts
packages/diagram/src/layered/bands.ts
packages/diagram/src/layered/cloudFixture.ts
packages/diagram/src/layered/clusterSpans.ts
packages/diagram/src/layered/cycles.ts
packages/diagram/src/layered/expand.ts
packages/diagram/src/layered/fixtures.ts
packages/diagram/src/layered/inward.ts
packages/diagram/src/layered/level.ts
packages/diagram/src/layered/order.ts
<!-- done: 3 findings, files read: 10 -->
