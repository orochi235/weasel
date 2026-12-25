## A body with no eligible ports masks eligible bodies behind it
- where: packages/diagram/src/connectTargets.ts:158 (bodyEndAt)
- scenario: Put a participant declaring ports: [] over a connectable rectangle and release a body connector in their overlap, away from the rectangle's ports. The top body wins the geometry scan and is then discarded, so the rectangle receives no connection. Port eligibility should be applied before picking the topmost candidate, as it is for port landings.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: port eligibility checked after selecting the body
- confidence: sure

## Body connectors can change sides on release when ports are hidden
- where: packages/diagram/src/connectTargets.ts:209 (portFor)
- scenario: Hide a rectangle's east port with showsPort and drag a body connector to the center of a node to its right, far enough from its ports to get a body landing. Preview excludes the hidden port from the source body's facing-port candidates, but the default committed edge considers it and can switch to the east side immediately on release.
- evidence: read
- severity: medium
- fix: packages/diagram/src/connect.ts, packages/diagram/src/edge.ts
- size: design
- cause: preview and derived edge use different port candidate sets
- confidence: sure

## Fitted containers can overlap their siblings after seeding
- where: packages/diagram/src/dataContainerPlace.ts:126 (placeContainers)
- scenario: Inside a fixed-size container, put a fitted container with one unpositioned node and put another unpositioned node directly under the fixed-size container. When the fitted member is seeded on the row below the other node, their boxes start one pad apart. The fitted container then expands upward by the header plus padding, covering the other node. Placement should reserve its fitted bounds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fitted container insets are ignored during seeding
- confidence: sure

## Seeded region members can overlap neighboring nodes' attached content
- where: packages/diagram/src/dataContainerPlace.ts:44 (seedRows)
- scenario: Place two unpositioned nodes in a boxed region, with a mark extending beyond the first node's right side by more than the row padding. The second node starts one pad after the first node's bare box and overlaps the mark. The same placement code reserves margins for explicitly positioned nodes, and should reserve them for seeded nodes as well.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: row seeding advances by bare node bounds
- confidence: sure

## A pool can grow twice for the same undersized lane
- where: packages/diagram/src/dataContainers.ts:141 (laneSizes)
- scenario: Give a vertical pool a 100-unit box, one lane sized 20, and one lane with no size. The first sizing pass allocates 80 to the unsized lane and clamps the first to 40, giving layout a 120-unit pool. Placement repeats sizing with 120 and produces a 140-unit pool. The specified lane should consume its clamped 40 before distributing the remaining 60, so the pool fits its requested box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lane share subtracts sizes before applying minimums
- confidence: sure

## Default connect commits an invisible edge for participants supplied by a custom reader
- where: packages/diagram/src/connect.ts:262 (createConnectAction)
- scenario: Use the documented createDiagramNodes reader to supply ports to unstamped nodes by kind and pass it as read to the ports contribution. The drag finds the ports and previews the edge, but the committed default derivation uses the stock reader, gets no ports from these nodes, and draws nothing. The default commit should preserve the reader used by the action, or require a matching derivation for this configuration.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: default derivation drops the participant reader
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

<!-- done: 6 findings, files read: 9 -->
