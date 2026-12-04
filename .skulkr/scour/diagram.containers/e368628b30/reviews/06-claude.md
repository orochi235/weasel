# Findings: diagram.containers

## Release members with a `commitRelease` writes one history entry per region, not the one entry the action promises
- where: packages/diagram/src/containers/containerActions.ts:236 (createReleaseMembersAction run)
- scenario: a consumer passes `commitRelease: (id) => releaseMembers(scene, id)` (or any commit that writes `opts.scene`) and runs Release members on three selected containers → three undo entries, so one Undo restores only the last container; the action's doc says "removes each selected container and keeps what it holds, in one history entry". The default path wraps the loop in `scene.batch('Release members', …)`; the `commitRelease` path loops bare. Wrapping the commit loop in the same `opts.scene.batch` makes both paths one entry.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/containerActions.ts
- size: line
- cause: batch applied on one path only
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
