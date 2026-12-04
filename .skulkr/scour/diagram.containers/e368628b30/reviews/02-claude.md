# Findings: diagram.containers

## Release members with a custom `commitRelease` writes one history entry per region, not one for the command
- where: packages/diagram/src/containers/containerActions.ts:243 (createReleaseMembersAction, run)
- scenario: a consumer passes `commitRelease` (documented as running "for each selected region in place of `releaseMembers`") whose body writes the scene, e.g. `(id) => releaseMembers(scene, id)` plus a log. With three containers selected, `run` calls `commit(id)` three times outside any `scene.batch`, so one "Release members" command leaves three undo entries and Undo restores only the last container. The default path wraps the loop in `opts.scene.batch('Release members', …)`, and the action's doc promises "in one history entry". The two paths answer the history question differently.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/containerActions.ts
- size: line
- cause: custom commit loop not wrapped in `scene.batch`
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
