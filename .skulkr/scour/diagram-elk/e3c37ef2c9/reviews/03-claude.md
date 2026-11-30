## endPorts picks a node's face against its margin footprint, not its real box, so a node with an uneven margin gets a port on the wrong side
- where: packages/diagram-elk/src/elkPlan.ts:224 (endPorts / nearest)
- scenario: a node 80×40 with `margin: { top: 0, left: 0, bottom: 0, right: 100 }` (a label to its right), edge naming no port. `planWithMargins` hands `planFrom` the footprint (180×40), and `nearest` builds `box` from `graph.node(id).bounds` (the footprint) while the route end has already been pulled onto the real box by `pulledOnto`. An edge ELK brings in from the right ends at the real right face, (80, 25). `faceOf(footprint, (80,25))` is 'bottom' (15 from the bottom, 100 from the footprint's right), and `faceOf(footprint, rightPort=(80,20))` is 'top', so `onFace` holds only the bottom port and the edge is given `to: 'bottom'` though the wire meets the right side. It should classify against the real box (`boxOf`) and the real node's ports.
- evidence: read (footprint.ts `footprintNode` grows `bounds` and keeps ports at their real points; elkPlan.ts `boxOf` exists but `endPorts` does not use it)
- severity: medium
- fix: packages/diagram-elk/src/elkPlan.ts
- size: function
- cause: face test uses footprint bounds
- confidence: likely

## pulledOnto moves a route end onto the real box along one axis only, leaving it in the margin band off the box
- where: packages/diagram-elk/src/elkPlan.ts:247 (pulledOnto)
- scenario: a node with a wide side margin (label to its right), and several edges arriving at its top. ELK spreads their ends across the whole footprint top face, so some land at an x above the label, past the real box's right edge. For a vertical last leg, `pulledOnto` clamps only y to `[box.y, box.y + height]` and keeps x, so the route end and `routes` entry sit in empty space beside the box rather than on it. It should also clamp (or reject) the coordinate along the face.
- evidence: read
- severity: low
- size: line
- cause: clamp on leg axis only
- confidence: likely

## A spacing or node-placement option given by a short ELK id is set on the root but not on any cluster
- where: packages/diagram-elk/src/toElk.ts:162 (spacingOf), packages/diagram-elk/src/elkPlan.ts:90 (shortIds)
- scenario: `elkPlan(graph, { elkOptions: { 'spacing.edgeNode': '40' } })` or `'layered.spacing.edgeNodeBetweenLayers'`. `shortIds` rewrites a key only when it is a suffix of a derived id; anything else keeps its bare form. `spacingOf`'s regex demands an `elk.` / `org.eclipse.elk.` prefix, so the option never reaches the clusters' own options, and the contents of every cluster are spaced by ELK's default while the top level uses the caller's value. The same option spelled `elk.spacing.edgeNode` is passed down. The comment above `shortIds` says ELK takes any dotted suffix, so both spellings are ones a caller can use.
- evidence: read
- severity: low
- fix: packages/diagram-elk/src/elkPlan.ts, packages/diagram-elk/src/toElk.ts
- size: function
- cause: suffix ids normalized only for derived keys
- confidence: likely

## toElk, exported, reads direction, algorithm and hierarchy handling only under their `elk.` ids
- where: packages/diagram-elk/src/toElk.ts:183 (enumOption), used by crossAxis and minimumTransposed
- scenario: a caller of the public `toElk(graph, { 'elk.algorithm': 'layered', direction: 'DOWN', hierarchyHandling: 'INCLUDE_CHILDREN' })`, which ELK accepts. `enumOption` sees no `elk.direction` and no `elk.hierarchyHandling`, so `minimumTransposed` is false and a cluster's `minWidth` is written unswapped; under the axis swap the comment documents for elkjs 0.12, it becomes a minimum height. `crossAxis` also falls back to 'width' for `direction: 'RIGHT'`, so an offset label's extra room goes on the wrong axis. Through `elkPlan` the keys are normalized first, so only direct `toElk` callers reach this.
- evidence: read
- severity: low
- size: function
- cause: suffix ids not resolved in toElk
- confidence: likely

## With `hierarchyHandling: SEPARATE_CHILDREN` in elkOptions, clusters get no direction or algorithm, yet labels and minimums assume the root's
- where: packages/diagram-elk/src/toElk.ts:118 (boxOf), packages/diagram-elk/src/toElk.ts:162 (spacingOf)
- scenario: `elkPlan(graph, { direction: 'right', elkOptions: { 'elk.hierarchyHandling': 'SEPARATE_CHILDREN' } })`. ELK lays each compound node out separately from its own options, and a cluster's options carry only spacing, node placement, padding and size (`inherited`, `clusterOptions`). So each cluster's contents use ELK's default direction and algorithm, not `RIGHT`, while `crossAxis` sizes their labels' offset room for the root's direction. The diagram's `direction` is silently dropped inside every cluster.
- evidence: read (ELK not run; based on ELK reading options per compound node, which the `spacingOf` comment itself relies on)
- severity: low
- size: function
- cause: only spacing copied to compound nodes
- confidence: likely

## Files read
packages/diagram-elk/src/elkGraph.fixture.ts
packages/diagram-elk/src/elkPlan.ts
packages/diagram-elk/src/fromElk.ts
packages/diagram-elk/src/index.ts
packages/diagram-elk/src/toElk.ts

<!-- done: 5 findings, files read: 5 -->
