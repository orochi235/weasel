## Body connections can switch sides on release when ports are filtered
- where: packages/diagram/src/connectTargets.ts:204 (portFor)
- scenario: Hide a rectangle's east port with showsPort, then drag onto its body from the east with the pointer outside all snap radii. The preview chooses among the remaining ports, but the committed body end carries no port or filter and edgeRouter chooses the east port when it resolves the same aim.
- evidence: read
- severity: medium
- fix: packages/diagram/src/connect.ts, packages/diagram/src/edge.ts, packages/diagram/src/edgeTrait.ts
- size: design
- cause: preview-only port filtering
- confidence: sure

## A deleted source can still be used to commit a connector
- where: packages/diagram/src/connect.ts:313 (onEnd)
- scenario: Delete the source through an external scene edit while the connector tool is dragging, then release over a valid second node. The target resolver only validates that second node and commitEdgeToScene sends an add with the deleted ID in dependsOn. The default edge router needs both dependencies and cannot draw that edge. The drag should stop committing when its source disappears.
- evidence: read
- severity: medium
- fix: packages/diagram/src/connectTargets.ts
- size: function
- cause: source validity captured only at press
- confidence: likely

## An unknown router key can preview with a different router from the committed edge
- where: packages/diagram/src/connect.ts:271 (createConnectAction)
- scenario: Supply a registry with a custom straight entry, configure router to a saved key absent from that registry, and provide the matching edgeDerivePath. The preview uses the registry's straight entry, while the committed edge resolves the missing key to the built-in straight router.
- evidence: read
- severity: low
- fix: packages/diagram/src/edge.ts
- size: line
- cause: separate router fallback rules
- confidence: sure

## A body that cannot accept connectors masks a connectable body underneath
- where: packages/diagram/src/connectTargets.ts:156 (bodyEndAt)
- scenario: Overlap two participants, then use showsPort to hide every port on the top one. A body drag or drop in the overlap outside port snap range finds the top body, discards it and stops. The lower participant is the topmost eligible body and should remain reachable there.
- evidence: read
- severity: low
- fix: packages/diagram/src/connectTargets.ts
- size: function
- cause: eligibility checked after picking the top hit
- confidence: likely

## A refusal outlines the unrotated box of a rotated target
- where: packages/diagram/src/connectTargets.ts:84 (refusalMarks)
- scenario: Have canConnect return a reason when dropping on a long, narrow participant rotated 90 degrees. The target is hit in its rotated position, but the refusal outline is a horizontal rectangle across the vertical participant.
- evidence: read
- severity: low
- fix: packages/diagram/src/connectTargets.ts
- size: function
- cause: refusal outline omits the pose rotation
- confidence: sure

## Auto-placed members of boxed regions can overlap each other's outside labels
- where: packages/diagram/src/dataContainerPlace.ts:30 (seedRows)
- scenario: Put two nodes with outside text margins in a fixed container without giving either node an at. The row packs their bare widths and heights and never adds each new footprint to the occupied list. A right margin larger than the placement padding extends into the next node, while the same margin is respected for a node with an authored at.
- evidence: read
- severity: medium
- fix: packages/diagram/src/dataContainerPlace.ts
- size: function
- cause: auto placement advances by bare body dimensions
- confidence: sure

## A short explicit lane can grow its pool a second time after layout
- where: packages/diagram/src/dataContainers.ts:143 (laneSizes)
- scenario: Give a pool height 200 with one lane sized 20 and one with no size. Layout sees a height of 220 because the explicit lane is raised to the 40-unit minimum after the other lane has been allotted 180. Placement divides the 220-unit pool again using the original explicit size of 20, yielding 40 plus 200 and painting a 240-unit pool. That final box can overlap everything the layout put immediately after it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/dataContainers.ts
- size: line
- cause: lane sharing subtracts explicit sizes before clamping them
- confidence: sure

## Files read

packages/diagram/src/connect.ts
packages/diagram/src/connectTargets.ts
packages/diagram/src/connectorTool.ts
packages/diagram/src/containerLadder.ts
packages/diagram/src/contribution.ts
packages/diagram/src/dataClusters.ts
packages/diagram/src/dataColors.ts
packages/diagram/src/dataContainerPlace.ts
packages/diagram/src/dataContainers.ts
<!-- done: 7 findings, files read: 9 -->
