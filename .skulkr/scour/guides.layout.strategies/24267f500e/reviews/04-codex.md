## A null cell rectangle crashes the legacy snap picker
- where: packages/guides/src/layout/snaps.ts:78 (isCellMeta)
- scenario: A caller builds a target with `meta: { cellRect: null }` to represent an unavailable cell rectangle. With no matching hitBounds, cellThenNearest passes null to the rectangle test and throws instead of considering the next target or falling back to nearest.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: typeof null passes the object guard
- confidence: sure

## nearestWithin mixes the original radius with the current options
- where: packages/guides/src/layout/snaps.ts:37 (nearestWithin)
- scenario: A host constructs a picker with a shared options object and changes tolerance from 5 to 20. A target 10 units away is still rejected, but changing the same option to a negative number immediately disables snapping. The picker should use one consistent radius.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mixed captured and live option reads
- confidence: sure

## A NaN cache limit disables per-container eviction
- where: packages/guides/src/layout/perContainer.ts:51 (createPerContainerStrategy)
- scenario: An editor parses a blank cache size with parseInt and passes the resulting NaN. As the editor visits new containers, cached strategies and everything they close over accumulate indefinitely because the size comparison is always false.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked cache limit
- confidence: sure

## Wrapping a strategy adds an extra layout pass on mixed membership edits
- where: packages/guides/src/layout/perContainer.ts:74 (createPerContainerStrategy)
- scenario: In one batch, replace one of a container's two children with another. A strategy with only childPoses that centers a lone child and preserves poses with two children would keep the surviving child's position. Wrapped, the synthetic depart first centers the survivor alone, and the synthetic arrive then preserves that intermediate position. The wrapper promises the behavior of an absent method.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/layoutPass.ts
- size: design
- cause: synthetic depart changes scene-pass dispatch
- confidence: sure

## An elliptical ring reports the wrong outward angle
- where: packages/guides/src/layout/strategies/arrangements.ts:107 (ringSlots)
- scenario: On a 200 × 100 ellipse, a slot at parameter π/4 is offset from the center by roughly (70.71, 35.36). A slotToPose that uses the reported π/4 points 45° down, while the documented outward direction from the center is about 26.57°.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ellipse parameter used as radial heading
- confidence: sure

## A positive ring inset can send slots outside the container
- where: packages/guides/src/layout/strategies/arrangements.ts:99 (ringSlots)
- scenario: A responsive ring with inset 30 shrinks to a 100 × 20 container. Its vertical radius becomes −20, so the default first slot lands at y=30 relative to the container's top. Insetting should pull slots inward even when the container becomes too small for the configured inset.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inset flips the radius past the center
- confidence: sure

## Quadtree assigns an oversized child to the root
- where: packages/guides/src/layout/strategies/quadtree.ts:160 (depthOf)
- scenario: Drag a 120 × 120 child onto an empty 100 × 100 container, or insert it directly. The drag gets the root as a valid target and arrive accepts the child, which extends 10 units past every side. A child too large for even the root has no cell that fits and should be refused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: depth zero doubles as a failed fit
- confidence: sure

## A zero-height shelf makes pack lose the committed child order
- where: packages/guides/src/layout/strategies/pack.ts:70 (shelve)
- scenario: In a 10-wide pack with gap 0, place a 6-wide, zero-height horizontal line with id z before a 6-wide, 1-high box with id a. The wrap leaves both origins at (0, 0). The next resting arrangement breaks that tie in favor of a and moves the line below the box. A drop can therefore preview the line first and end with it second.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: distinct shelves share an origin and lose order
- confidence: sure

## Sequence arrival rejects a batch that fits when the first insert lands elsewhere
- where: packages/guides/src/layout/strategies/sequence.ts:190 (sequenceLayout)
- scenario: In a 10 × 3 pack with zero gap and 1-high children, start with widths [4, 4, 4, 6] in shelf order. Add two width-6 children in one edit, both proposed at (0, 2). The first is placed at the end, producing [4, 4, 4, 6, 6]. There is no way to insert the second into that order using three shelves. The entire edit is refused even though [4, new6, 4, new6, 4, old6] fits and preserves the held children's order.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: greedy insertion locks in each arrival before considering the next
- confidence: sure

## Sequence drop omits sibling changes that keep the same center
- where: packages/guides/src/layout/strategies/sequence.ts:162 (sequenceLayout)
- scenario: A custom slot arrangement has two slots at the same center with opposite angles, and slotToPose writes the angle to the pose. A snap policy can pick the second slot when dragging the first child. Reflow previews the sibling's new angle, but commitDrop drops the sibling's pose update because its center is unchanged.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: center equality used as pose equality
- confidence: sure

## Sequence layout loses the receiver for centerOf during commits and arrivals
- where: packages/guides/src/layout/strategies/sequence.ts:94 (sequenceLayout)
- scenario: A Sequencer implements centerOf as a method that calls this.order or reads another property of the sequencer. Target generation and nearest-index selection work with the receiver intact, but commitDrop or arrive can throw when moved invokes the extracted method with an undefined receiver.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inconsistent method binding
- confidence: sure

## Sequence drag strips node data that its own resting layout can use
- where: packages/guides/src/layout/strategies/sequence.ts:145 (sequenceLayout)
- scenario: A custom Sequencer uses LayoutChild.node.data to assign a child to a slot class. When an existing child is dragged within the container, its node is available in children but the strategy replaces that entry with an id-and-pose-only object. Target generation and preview can throw or assign the wrong class, although resting placement and direct arrivals have the node.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rebuilding the dragged child drops metadata
- confidence: sure

## A quadtree arrival reserves new cells for siblings without moving them there
- where: packages/guides/src/layout/strategies/quadtree.ts:222 (quadtree)
- scenario: With maxDepth 1, two 40-square siblings centered at (25, 25) and (75, 25) occupy separate cells of a 100-square container. Enlarge the bounds to 200 square while preserving their centers and insert a third child near (50, 150) in the same edit. In the enlarged tree both existing centers are in the top-left cell. arrive computes a move for one sibling to the top-right cell but only returns the joining child's pose. The scene applies arrive instead of the resting arrangement, so the sibling stays in a cell the tree assigns to someone else.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: occupancy is rebuilt from uncommitted sibling placements
- confidence: sure

## Infinite counts make the built-in arrangements grow arrays until failure
- where: packages/guides/src/layout/strategies/arrangements.ts:37 (rowSlots), packages/guides/src/layout/strategies/arrangements.ts:69 (gridSlots), packages/guides/src/layout/strategies/arrangements.ts:102 (ringSlots)
- scenario: A caller previews slots using a count computed from available space divided by a configurable pitch that is zero. Passing the resulting Infinity directly to any built-in arrangement yields an unbounded loop that fills memory or fails at the array length limit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unvalidated iteration bound
- confidence: sure

## Files read
packages/guides/src/layout/perContainer.ts
packages/guides/src/layout/snaps.ts
packages/guides/src/layout/strategies/arrangements.ts
packages/guides/src/layout/strategies/freeform.ts
packages/guides/src/layout/strategies/index.ts
packages/guides/src/layout/strategies/pack.ts
packages/guides/src/layout/strategies/quadtree.ts
packages/guides/src/layout/strategies/sequence.ts
<!-- done: 14 findings, files read: 8 -->
