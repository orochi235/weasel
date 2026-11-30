# diagram-elk findings

## A short-form id for the forced root-coordinate options sits beside the forced one, so `fromElk` can read positions in the wrong frame
- where: packages/diagram-elk/src/elkPlan.ts:73 (elkRootOptions / shortIds)
- scenario: `elkPlan(graph, { elkOptions: { 'json.edgeCoords': 'PARENT' } })` (or `'json.shapeCoords'`, `'shapeCoords'`). `shortIds` only canonicalizes a short key that is a suffix of one of the *derived* ids, and the two `json.*Coords` ids are not in that list. So the key stays `json.edgeCoords` next to `elk.json.edgeCoords: 'ROOT'`. ELK then holds two values for one option and picks one. If it picks the caller's, every route `fromElk` reads comes back relative to its container, not the root. `org.eclipse.elk.json.edgeCoords` is handled, because it is rewritten to `elk.` and overwritten. The doc says these options "are not the caller's to change". Every spelling of them should be overwritten.
- evidence: read
- severity: low
- fix: packages/diagram-elk/src/elkPlan.ts
- size: line
- cause: suffix canonicalization limited to the derived ids, not the forced ones
- confidence: likely

## Short-form spacing and node-placement options never reach clusters
- where: packages/diagram-elk/src/toElk.ts:172 (spacingOf), packages/diagram-elk/src/elkPlan.ts:84 (shortIds)
- scenario: `elkOptions: { 'spacing.edgeNode': '30' }`, `{ 'nodePlacement.bk.fixedAlignment': 'BALANCED' }` or `{ 'layered.spacing.edgeEdgeBetweenLayers': '20' }`. ELK takes all of these spellings at the root. `shortIds` rewrites a short key to `elk.` only when it names one of the derived options, so these stay short. `spacingOf` matches only `elk.`/`org.eclipse.elk.`-prefixed keys, so the cluster compound nodes don't inherit them. The spacing then holds at the top level and not inside any cluster: one option, two answers. The same keys written with the `elk.` prefix do reach clusters.
- evidence: read
- severity: low
- fix: packages/diagram-elk/src/elkPlan.ts, packages/diagram-elk/src/toElk.ts
- size: function
- cause: short ids are canonicalized only for derived options, and spacingOf matches prefixed ids only
- confidence: likely

## Non-orthogonal edge routing is read as a polyline, and spline control points become waypoints
- where: packages/diagram-elk/src/fromElk.ts:46 (fromElk), packages/diagram-elk/src/elkPlan.ts:228 (pulledOnto)
- scenario: `elkOptions: { 'elk.edgeRouting': 'SPLINES' }`, which `elkOptions` accepts ("everything else ELK takes"). For splines, ELK's `bendPoints` are Bézier control points. `fromElk` chains them into the route as polyline vertices, so `waypoints` sends the drawn wire through control points that are off the curve. With `POLYLINE`, the end legs are diagonal, so `pulledOnto` returns the end unchanged. A node with a `margin` is then left with its route ending at the footprint, a margin's distance short of the box. Only orthogonal routing reads back correctly. Either reject/override the routing option or handle each mode.
- evidence: read
- severity: low
- fix: packages/diagram-elk/src/elkPlan.ts, packages/diagram-elk/src/fromElk.ts
- size: function
- cause: route reader assumes orthogonal sections
- confidence: likely

## `endPorts` sorts ports and the met point onto faces of the footprint, not the node's box
- where: packages/diagram-elk/src/elkPlan.ts:199 (endPorts → nearest)
- scenario: A node with a `margin` (a label underneath, say `margin.bottom = 60` on an 80×40 box). `graph` here is the laid graph, so `box` is the footprint (80×100). The node's real ports sit inside it, on the real box. `faceOf` measures to the footprint's sides. The bottom port at (40, 40) is 40 from top, left and right and 60 from bottom, so it is classed `top`. The right port (80, 20) is `right`. An edge whose route ELK ends on the real box's bottom face, off center at (60, 40), is classed `right` (distance 20). `onFace` is then the right port alone and gets named, even though the declared bottom port lies on the face the wire meets. This is the cross-the-box wire the doc comment says the face filter exists to prevent. Use the real box (`boxOf`, or the real node's bounds at `shift(at)` plus margin) for `faceOf`.
- evidence: read
- severity: low
- size: function
- cause: face test uses footprint bounds for margin nodes
- confidence: likely

## `toElk` reads a missing direction as down, but ELK's layered default is right
- where: packages/diagram-elk/src/toElk.ts:194 (crossAxis)
- scenario: `toElk` is public. A caller passes root options without `elk.direction` (`toElk(graph, { 'elk.algorithm': 'layered' })`), or uses ELK's short id `direction: 'RIGHT'` (`enumOption` reads only the `elk.` and `org.eclipse.elk.` spellings). `crossAxis` answers `'width'`, but ELK lays ranks left to right. A label with an `offset` then gets its doubled room along the rank axis instead of across it, and ranks leave too little room for it. `minimumTransposed` reads the same missing or short key. `elkRootOptions` always writes `elk.direction`, so only direct `toElk` callers hit this.
- evidence: read
- severity: low
- size: function
- cause: missing/short-id direction defaulted differently than ELK
- confidence: likely

## Files read
packages/diagram-elk/src/elkGraph.fixture.ts
packages/diagram-elk/src/elkPlan.ts
packages/diagram-elk/src/fromElk.ts
packages/diagram-elk/src/index.ts
packages/diagram-elk/src/toElk.ts

<!-- done: 5 findings, files read: 5 -->
