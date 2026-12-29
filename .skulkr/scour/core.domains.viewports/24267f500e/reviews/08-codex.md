## Switching scenes can run a canceled pose producer
- where: packages/core/src/domains/poseRun/usePoseRun.ts:181 (tick)
- scenario: A run has published in scene A and its options switch to scene B. An A override subscriber calls cancel when A's overrides clear. holdNow drops the old hold and synchronously triggers that subscriber, but then acquires a new hold and tick calls step anyway. The canceled producer can still advance its simulation or perform other side effects. Check that the run survived releasing A before acquiring or stepping in B.
- evidence: read
- severity: medium
- size: function
- cause: missing run identity check after synchronous release
- confidence: sure

## A pose producer can publish over a hold acquired during its frame
- where: packages/core/src/domains/poseRun/usePoseRun.ts:189 (tick)
- scenario: A step starts another scene override hold on a node and returns a pose for that same node, for example when a frame triggers a synchronous handoff to an editing operation. The pinned map was captured before calling step, so a fresh pose run entry is stacked on top of the new owner. The node draws at the run's pose until a later frame or commit drops it. The frame should honor the new owner immediately.
- evidence: read
- severity: medium
- size: function
- cause: stale ownership snapshot after producer callback
- confidence: sure

## Relative presentation steps get stuck on pages with identical fits
- where: packages/core/src/domains/presentation/presentationStep.ts:71 (pageShown)
- scenario: Supply three placed pages through the documented pages callback. Put A and B at the same center with different sizes and use fit.zoom 'keep', then put C elsewhere. Next from A reports B, but A and B produce the same camera. The next press finds A again and selects B indefinitely. A step after a successful arrival at B should advance to C while the camera stays at that fit.
- evidence: read
- severity: medium
- size: design
- cause: camera fit used as sole page identity
- confidence: sure

## Entered boolean chrome still outlines operands hidden by a live edit
- where: packages/core/src/domains/selection/enteredOperands.ts:30 (enteredOperandOutlines)
- scenario: Edit an operand inside an entered boolean while a transform follower schedules it for preview removal. The dispatcher publishes a hidden override and the boolean derivation excludes the operand using its shown node. The chrome walker checks the stored node's hidden flag and continues to outline the removed operand during the edit.
- evidence: read
- severity: medium
- size: function
- cause: stored visibility used alongside effective geometry
- confidence: sure

## A marker drag sends the old source's aim to a replacement source
- where: packages/core/src/domains/viewports/viewMarker.ts:170 (grabViewMarker)
- scenario: Start dragging a marker on a 2D camera, then replace its source prop with another camera whose visible rect has a different size and center. The next move routes to the new writer but supplies the original camera's rect plus the drag delta. The replacement jumps to the old camera's zoom and position instead of panning its own aim. Switching between 2D and 3D sources can send the writer an aim of the wrong kind.
- evidence: read
- severity: medium
- size: function
- cause: live writer paired with stale drag baseline
- confidence: sure

## A path effect reads a turned derived source at its unturned outline
- where: packages/core/src/domains/pathEffects/readSource.ts:45 (readShape)
- scenario: Use a root derived-path mark with a non-square outline and a 90-degree rotation on its pose as a path-effect source. This is a supported derived mark: the derived painter hands the path to the node wrapper, which rotates it around the pose. The dependency's derived path has no such wrapper, and readShape returns it verbatim. The effect and hidden-source chrome use the horizontal outline even though the source paints vertically. The stored override path branch of SceneDep already applies its pose frame, so these paths need to be distinguished.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/effectivePose.ts, packages/core/src/core/scene/nodeFnTypes.ts
- size: design
- cause: raw derived path treated as fully framed geometry
- confidence: sure

## Reparenting changes entered-group scope without invalidating its version
- where: packages/core/src/domains/selection/enteredGroupScope.ts:38 (createEnteredGroupScope)
- scenario: Enter group G and move a mark from G to the scene root. The mark changes from full-alpha and interactive to dim and unreachable, but the entered id stays G. The entered-group store emits no event and getVersion compares only the entered id, so a consumer caching scope answers by its documented version keeps the old answers.
- evidence: read
- severity: medium
- size: function
- cause: ancestry-dependent scope watches only entered id
- confidence: sure

## Files read

packages/core/src/domains/pathEffects/hiddenSources.ts
packages/core/src/domains/pathEffects/index.ts
packages/core/src/domains/pathEffects/readSource.ts
packages/core/src/domains/pathEffects/useEffectSourcesLayer.ts
packages/core/src/domains/poseRun/index.ts
packages/core/src/domains/poseRun/usePoseRun.ts
packages/core/src/domains/presentation/index.ts
packages/core/src/domains/presentation/presentationContribution.ts
packages/core/src/domains/presentation/presentationStep.ts
packages/core/src/domains/selection/enteredGroupFrame.ts
packages/core/src/domains/selection/enteredGroupScope.ts
packages/core/src/domains/selection/enteredOperands.ts
packages/core/src/domains/viewports/aim.ts
packages/core/src/domains/viewports/index.ts
packages/core/src/domains/viewports/viewMarker.ts
packages/core/src/domains/viewports/viewMarkerDrag.ts
packages/core/src/domains/viewports/viewResolver.ts
packages/core/src/domains/viewports/viewportLayer.ts
packages/core/src/domains/viewports/viewportLayer.typetest.ts

<!-- done: 7 findings, files read: 19 -->
