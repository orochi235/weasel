## Body previews and default commits can choose different ports
- where: packages/diagram/src/connectTargets.ts:209 (portFor)
- scenario: Use the connector tool with showsPort hiding left-facing ports, and release in the center of a node to the right of the source. The preview chooses among visible ports, but the committed body end stores no port and the default derived route can pick the hidden left port. Releasing should preserve the previewed route under unchanged geometry.
- evidence: read
- severity: medium
- fix: packages/diagram/src/connect.ts, packages/diagram/src/edge.ts
- size: design
- cause: preview-only port filtering
- confidence: sure

## A body with no visible ports masks a connectable body underneath
- where: packages/diagram/src/connectTargets.ts:156 (bodyEndAt)
- scenario: Overlap two diagram nodes, hide all ports on the upper one with showsPort, and aim inside both away from snap radii. The resolver picks the upper body and then rejects it, so the lower body cannot start or receive the drag at that point. Body eligibility should be checked before choosing the topmost candidate.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: eligibility check after hit ranking
- confidence: sure

## Custom participant readers are dropped by the default connect commit
- where: packages/diagram/src/connect.ts:264 (createConnectAction)
- scenario: Supply a read callback for application nodes whose diagram traits are stored outside the default data field. Their ports appear and the drag previews normally. Release creates an edge whose default derive path reads the standard trait field and cannot resolve the ports, so the edge disappears. The default commit needs the same reader or an explicit requirement for a matching derive path.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: reader omitted from commit configuration
- confidence: sure

## An unknown router key previews with a different fallback than the committed edge
- where: packages/diagram/src/connect.ts:271 (createConnectAction)
- scenario: Register a custom router under straight, use the same registry for the action and its documented matching edgeDerivePath, then draw with a saved router key that is no longer registered. The preview uses the registry's custom straight while resolveRouter falls back to the built-in straight on release.
- evidence: read
- severity: medium
- fix: packages/diagram/src/edge.ts
- size: line
- cause: independent router fallback rules
- confidence: sure

## An allowed same-node body connection previews without its self-loop
- where: packages/diagram/src/connectTargets.ts:246 (preview)
- scenario: In a state-machine editor, set canConnect to permit self-transitions and drag from a state's body back into its interior. With a straight router the preview resolves the two ends against the same center and supplies no bend, while the committed route picks loop ports and an outside waypoint. The preview should show the loop the release will produce.
- evidence: read
- severity: medium
- fix: packages/diagram/src/edge.ts
- size: function
- cause: preview bypasses self-loop resolution
- confidence: sure

## The ambient ports contribution silently accepts a body-start option it cannot route
- where: packages/diagram/src/contribution.ts:67 (createDiagramPortsContribution)
- scenario: Pass startFrom: 'body' in the contribution's declared options and start a drag at a node's center. The contribution is eligible only for a port-layer claim and its drag binding also requires a port, so the action never receives the press. The contribution's type should exclude this option if it only supports port presses.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: action options exposed beyond binding capabilities
- confidence: sure

## Automatic container placement ignores the footprints of unplaced nodes
- where: packages/diagram/src/dataContainerPlace.ts:39 (seedRows)
- scenario: Put two nodes without at in a wide boxed container and give the first an east port label that extends beyond the row padding. fromData passes the measured label margin in sizes, but seedRows puts the second node one pad after the first node's bare box, overlapping the label. The row should reserve each node's full footprint.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: row placement uses bare dimensions
- confidence: sure

## Minimum lane sizes can expand a pool even when its lanes fit
- where: packages/diagram/src/dataContainers.ts:141 (laneSizes)
- scenario: Give a vertical pool height 200, one lane size 30 and one lane without a size. The first lane floors to 40, but the second already took 170 based on the raw size of 30, so poolBoxFor expands the pool to 210. The two lanes fit at 40 and 160, preserving the authored pool height.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: remaining room computed before lane minimums
- confidence: sure

## Hiding a participant's port affordances leaves those ports available as drop targets
- where: packages/diagram/src/contribution.ts:65 (createDiagramPortsContribution)
- scenario: Pass shows to hide all port chrome on a read-only class of diagram nodes while keeping those nodes in participants. Drag from a visible port toward a hidden one. The port layer honors shows, but the action's target resolver only applies offersPorts and showsPort, so the connector snaps to and commits on an invisible port. Grab and drop eligibility should agree for this contribution.
- evidence: read
- severity: medium
- fix: packages/diagram/src/connect.ts, packages/diagram/src/connectTargets.ts
- size: design
- cause: node visibility predicate consumed only by chrome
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

<!-- done: 9 findings, files read: 9 -->
