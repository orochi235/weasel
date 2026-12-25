## Body-glued edges can change ports as soon as they are released
- where: packages/diagram/src/connectTargets.ts:209 (portFor)
- scenario: A connector tool uses `showsPort` to hide east-facing ports. Drag from the center of a shape toward a shape on its right. The preview aims through a visible port, but the committed body end stores no port and resolves against the full set, so it can leave from the hidden east port immediately.
- evidence: read
- severity: medium
- fix: packages/diagram/src/connect.ts, packages/diagram/src/edge.ts
- size: design
- cause: different candidate sets for preview and committed body ends
- confidence: sure

## A portless foreground shape masks a connectable body behind it
- where: packages/diagram/src/connectTargets.ts:156 (bodyEndAt)
- scenario: Overlap two shapes, with a visible port on the rear shape and all ports hidden by `showsPort` on the foreground shape. Away from explicit port snap zones, body lookup picks the foreground hit and discards it, so the eligible rear body is never considered.
- evidence: read
- severity: low
- fix:
- size: function
- cause: eligibility applied after topmost hit selection
- confidence: sure

## An unknown router key can preview a different route from the committed edge
- where: packages/diagram/src/connect.ts:271 (createConnectAction)
- scenario: A host registers its own `straight` router and passes the same registry to the action and its registered edge derivation. When a saved router key is absent from the registry, the preview calls the host's `straight` while the committed edge uses the built-in straight router.
- evidence: read
- severity: low
- fix:
- size: line
- cause: separate router fallback rules
- confidence: sure

## The default commit drops the custom participant reader
- where: packages/diagram/src/connect.ts:266 (createConnectAction)
- scenario: Supply `read` to expose diagram traits on ordinary scene marks that have no native diagram trait. The connect action finds their ports and previews a route. The default derivation reads the native traits and the edge can have different ports or no route. The option documentation describes supplying a matching derivation for routers and frames but omits the reader.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reader used for targeting and omitted from default derivation
- confidence: sure

## A small declared lane can unnecessarily grow a fixed-size pool
- where: packages/diagram/src/dataContainers.ts:141 (laneSizes)
- scenario: Give a pool 200 units along its stack and two lanes, one with size 20 and the other unsized. The declared lane is raised to the 40-unit minimum, but the unsized lane gets 180 because the remainder was computed using 20. The pool grows to 220 even though 40 and 160 fit its original box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: remaining space calculated before clamping explicit sizes
- confidence: sure

## Automatically placed lane members can overlap their neighbors' outside labels
- where: packages/diagram/src/dataContainerPlace.ts:39 (seedRows)
- scenario: Put a node with an outside pin caption and another unpositioned node in the same lane. Row packing advances by body width plus padding and checks only body rectangles for the candidate, so the caption can extend into its neighbor. The placement sizes already carry the caption's footprint margin.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: automatic placement packs bodies instead of footprints
- confidence: sure

## A permitted body self-loop previews as a line with no loop
- where: packages/diagram/src/connectTargets.ts:235 (preview)
- scenario: A state-machine editor supplies `canConnect` that permits self-loops. Drag from the interior of a state back into its interior, away from its port snap zones. Both preview ends aim at the same box center and resolve to the same port with no loop waypoint. Release draws an outside loop because committed routing applies the self-loop rule.
- evidence: read
- severity: medium
- fix: packages/diagram/src/edge.ts
- size: function
- cause: preview bypasses the committed self-loop rule
- confidence: sure

## A fitted region inside a lane can begin over the lane header
- where: packages/diagram/src/dataContainerPlace.ts:126 (placeContainers)
- scenario: Put a fitted container with one unpositioned node inside a lane. The node seeds one pad below the lane body's top, then the fitted box extends above it by its own header height plus that pad. For a lane with a top header, the fitted container extends into or across the lane header even though its whole footprint should seat in the lane body.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: descendant seating ignores fitted ancestor insets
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

<!-- done: 8 findings, files read: 9 -->
