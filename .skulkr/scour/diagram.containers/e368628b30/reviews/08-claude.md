## Release members with a custom `commitRelease` runs each region's commit outside one batch, so a multi-region release is several undo entries
- where: packages/diagram/src/containers/containerActions.ts:239 (createReleaseMembersAction run)
- scenario: a host passes `commitRelease` that writes the scene (e.g. its own release with extra bookkeeping) and selects two containers → the action calls `commit(id)` twice with no `scene.batch` around them, so Undo restores one container and leaves the other released. The default path wraps every release in `scene.batch('Release members', …)`, and the action's doc says "in one history entry"; the option path silently drops that.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/containerActions.ts
- size: line
- cause: batch only on default path
- confidence: likely

## `releasedFrom` treats any child of a pool as a lane, so releasing a non-lane region directly under a pool checks the wrong lanes and lands members past the pool
- where: packages/diagram/src/containers/containerStencils.ts:181 (releasedFrom), :199 (releasePlan)
- scenario: a container stored directly under a pool (built from data or by a host move; `lanesOf` skips it) is released → `releasedFrom` returns the pool because only the parent's role is checked, `lanesOf(pool).indexOf(id)` is -1, so `restackLocked` is asked with `kept = lanes.slice(0, -1)` and `moved = lanes.slice(0)` (every lane), refusing the release if any lane holds a locked node, and otherwise the members go after the pool in its parent instead of staying in the pool where the container was. The doc says the pool is used only "around a lane"; the code should also require `id`'s role to be `lane`.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/containerStencils.ts
- size: line
- cause: role of `id` not checked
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
