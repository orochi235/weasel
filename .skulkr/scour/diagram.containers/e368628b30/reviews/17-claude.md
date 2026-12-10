## Release members with a `commitRelease` writes one history entry per region, not one for the command
- where: packages/diagram/src/containers/containerActions.ts:237 (createReleaseMembersAction run)
- scenario: a consumer passes `commitRelease: (id) => releaseMembers(scene, id)` (or any commit that writes the scene) and selects three containers, then runs `diagram.releaseMembers` → the loop calls the commit three times outside any `scene.batch`, so each release lands as its own undo entry and one Undo restores only the last container. The default path wraps every release in one `scene.batch('Release members', …)`, and the action's doc promises "in one history entry"; the swappable commit silently drops that.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/containerActions.ts
- size: line
- cause: batch applied only on the default path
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

<!-- done: 1 findings, files read: 12 -->
