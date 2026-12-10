## A cluster's depth overlap in a 3D force run is measured from its body-center range, not its box, so clusters clear in depth get shoved and overlapping ones can be missed
- where: packages/diagram/src/forceClusters.ts:149 (inDepth)
- scenario: `force3` on a clustered graph where a cluster's members have different depths. Cluster A holds a body at z=0 with hd=100 and one at z=50 with hd=0, so its depth box is [-100, 100] while its centers span 0..50. A body B at z=150 with hd=10 has the box [140, 160], which clears A by 40, more than the default padding of 24. `inDepth` takes the box midpoints from `c0 + c1` and gets dz = 300 − 50 = 250, so gapZ = (200 + 20 − 250)/2 + 24 = 9 > 0. It reports an overlap and shoves A and B apart. Mirror cases report clear when the boxes overlap. The plane test (`clearance`) uses the box edges `x0 + x1`. The depth test should use `z0 + z1` the same way; `c0`/`c1` should only feed the "all level" check.
- evidence: read
- severity: low
- fix: packages/diagram/src/forceClusters.ts
- size: line
- cause: center of the z span taken from the body centers instead of the box edges
- confidence: sure

## `labelSize` hands `measure` the style without the font-size fallback it uses for the height, so width and height are sized at different font sizes
- where: packages/diagram/src/edgeLabel.ts:30 (labelSize)
- scenario: `edgeLabelSpec(edgeId, text, { layer, style: { fontFamily: 'Inter' }, measure })`, a style with no `fontSize`. The height comes out as `LABEL_STYLE.fontSize` (10), and the estimate path also measures at 10. The `measure` path, though, is called with the raw `style`, so a renderer measure reads an undefined size and measures at its own default (or fails). The box's width then comes from a different size than its height and than the text drawn. It should pass `{ ...style, fontSize: size }` on both paths.
- evidence: read
- severity: low
- size: line
- cause: font-size fallback applied to only one branch
- confidence: likely

## Files read
packages/diagram/src/diagramTypes/types.ts
packages/diagram/src/diagramViewProps.ts
packages/diagram/src/edge.ts
packages/diagram/src/edgeEndLayer.ts
packages/diagram/src/edgeId.ts
packages/diagram/src/edgeLabel.ts
packages/diagram/src/edgeStroke.ts
packages/diagram/src/edgeTrait.ts
packages/diagram/src/effect-audio.entry.ts
packages/diagram/src/effect.entry.ts
packages/diagram/src/entryMemo.ts
packages/diagram/src/faceCapCenter.ts
packages/diagram/src/faceMeasure.ts
packages/diagram/src/faceRemeasure.ts
packages/diagram/src/firstSight.ts
packages/diagram/src/fitContainers.ts
packages/diagram/src/footprint.ts
packages/diagram/src/force.bench.ts
packages/diagram/src/force.ts
packages/diagram/src/force3.ts
packages/diagram/src/forceClusters.ts
packages/diagram/src/forceTerms.ts

<!-- done: 2 findings, files read: 22 -->
