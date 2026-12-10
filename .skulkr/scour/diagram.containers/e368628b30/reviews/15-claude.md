## Releasing a container a pool holds outside its lanes treats it as a lane: its members leave the pool
- where: packages/diagram/src/containers/containerStencils.ts:183 (releasedFrom), used at :197-201 and :206 (releasePlan)
- scenario: a pool holds a container directly, outside its lanes. `releaseMembers` itself counts "anything else it holds" as a pool's members, and the Mermaid state reader builds pools like this (docs/unruled.md, audit round 64). Release members on that container: `releasedFrom` returns the pool for any node whose parent is a pool, whatever its role. So (a) `lanes.indexOf(node.id)` is -1, and `restackLocked` runs with `kept = lanes.slice(0, -1)` and `moved = lanes.slice(0)`. That treats every lane as moved, so one locked lane anywhere in the pool refuses the release. (b) The members go to the pool's parent just after the pool (`index` +1), not into the pool where the container was. Expected: a non-lane container in a pool releases like any other container, with members taking its place in the pool and no restack check.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerStencils.ts
- size: line
- cause: releasedFrom tests the parent's role, not that the node is a lane
- confidence: sure

## A pool refuses a drop of a non-lane node it already holds, so dragging one within its pool moves it out
- where: packages/diagram/src/containers/canDropInto.ts:39-43 (diagramCanDropInto, allowed)
- scenario: a pool holds a state or shape outside its lanes (for example, one read in from Mermaid). The user drags that node a little, still inside the pool's body. `allowed(pool, [node])` takes the pool branch, which demands that every id is a lane, so it returns false before the "already in this parent" shortcut on line 47 is reached. The drop can't stay in the pool and lands in the next container out (or the top level). Expected: a node the pool already holds may stay in it, as the `canReparent` shortcut already intends for every parent.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/canDropInto.ts
- size: line
- cause: already-in shortcut runs after the role rules instead of before
- confidence: likely

## Files read
packages/diagram/src/containers/canDropInto.ts
packages/diagram/src/containers/containerActions.ts
packages/diagram/src/containers/containerLayout.ts
packages/diagram/src/containers/containerStencils.ts
packages/diagram/src/containers/containerTitle.ts
packages/diagram/src/containers/index.ts
packages/diagram/src/containers/laneBoundaryLayer.ts
packages/diagram/src/containers/laneStack.ts
packages/diagram/src/containers/layouts.ts
packages/diagram/src/containers/regionSpecs.ts
packages/diagram/src/containers/titlePose.ts
packages/diagram/src/containers/trait.ts

<!-- done: 2 findings, files read: 12 -->
