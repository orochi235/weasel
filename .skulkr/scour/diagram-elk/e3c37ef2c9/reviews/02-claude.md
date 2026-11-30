## endPorts classifies faces against a margin node's footprint, not its box, so it picks a port on the wrong side
- where: packages/diagram-elk/src/elkPlan.ts:225 (endPorts, `nearest`)
- scenario: a node 80×40 with `margin: { bottom: 50 }` (a label below it), no ports named, an edge arriving from below. `graph` here is the footprint graph, so `box` is 80×90 and the declared ports are re-anchored inside it (`footprintNode`); the route end was pulled onto the real box's bottom (y = 40) by `pulledOnto`. `faceOf(box, …)` measures against the footprint: the `bottom` port at (40, 40) is 40 from top and left, 50 from bottom → classed `top`; a met point at (30, 40) is classed `left`. `onFace` is then just the `left` port, chosen over the `bottom` port 10 units away. The edge leaves by the left port though ELK routed it in from below. Should classify against the real box (`boxOf`'s bounds) when the node has a margin.
- evidence: read (traced faceOf with footprintNode's re-anchoring)
- severity: medium
- fix: packages/diagram-elk/src/elkPlan.ts
- size: function
- cause: footprint bounds used for face test while route ends sit on the real box
- confidence: likely

## pulledOnto clamps only the coordinate along the last leg, leaving an end inside a margin outside the box
- where: packages/diagram-elk/src/elkPlan.ts:256 (pulledOnto)
- scenario: a node with large `margin.left`/`right` (side labels) and several unported edges arriving in a `down` layout. ELK spreads their ends across the footprint's top face, some within the margin band. On a vertical last leg `pulledOnto` moves y onto `box.y` but keeps x, so an end at footprint x = −20 lands at (−20, box.y): beside the box, in mid-air, not on it. The perpendicular coordinate should also be clamped into the box (or the leg bent), so the route meets the node.
- evidence: read
- severity: low
- size: line
- cause: perpendicular coordinate not clamped
- confidence: likely

## A short-form spacing option in elkOptions reaches the root but not the clusters
- where: packages/diagram-elk/src/toElk.ts:166 (spacingOf), packages/diagram-elk/src/elkPlan.ts:83 (shortIds)
- scenario: `elkPlan(graph, { elkOptions: { 'spacing.edgeNode': '20' } })`. `shortIds` lengthens a short key only when it names a derived option, so `spacing.edgeNode` stays short and goes on the root. `spacingOf` copies to each cluster only keys matching `^(org\.eclipse\.)?elk\.(spacing\.|…)`, so this one is not copied, and every cluster lays out with ELK's default edge–node spacing while the top level uses 20. The same option written `elk.spacing.edgeNode` is copied. ELK accepts both forms (the comment on `shortIds` says so), so the two spellings give different layouts. Fix: match a dotted suffix in `spacingOf` or normalize every short key to `elk.` in `shortIds`.
- evidence: read (traced both functions)
- severity: low
- fix: packages/diagram-elk/src/elkPlan.ts, packages/diagram-elk/src/toElk.ts
- size: function
- cause: short ids normalized only for derived keys
- confidence: sure

## Files read
packages/diagram-elk/src/elkGraph.fixture.ts
packages/diagram-elk/src/elkPlan.ts
packages/diagram-elk/src/fromElk.ts
packages/diagram-elk/src/index.ts
packages/diagram-elk/src/toElk.ts

<!-- done: 3 findings, files read: 5 -->
