## A node factory can typecheck without the scene it needs to insert into
- where: packages/kernel3d/src/insert.ts:77 (InsertOptions)
- scenario: Pass a viewport and up with a node factory, using the same world parts accepted by the mint variant. The call typechecks, then throws while constructing the dep. The node variant should require a scene at compile time so the caller can supply one before mounting.
- evidence: read
- severity: medium
- size: design
- cause: scene is optional in both variants
- confidence: sure

## A 3D drag loses its fallback camera if the viewport collapses after the first move
- where: packages/kernel3d/src/deps.ts:57 (createCastableViewportReader)
- scenario: Start a single-node move with a valid viewport and no other overrides. On the first move, the descriptor caches the viewport before the move action installs its preview with hold.set. If the pane becomes zero-sized before the next pointer sample, the cached held list is empty, so translate returns the original pose and the preview jumps back. The drag should keep casting through the first sample's viewport. The existing mid-drag test makes an extra descriptor call after the preview is installed, which fills the held list and avoids this sequence.
- evidence: read
- severity: medium
- size: design
- cause: viewport captured before preview ownership exists
- confidence: sure

## A later nudge can reuse an ended drag's camera when another override holds the same node
- where: packages/kernel3d/src/deps.ts:57 (createCastableViewportReader)
- scenario: Move a node for at least two samples so its ID enters the viewport cache. End the drag while an independent override on that node remains active, such as an opacity animation. Collapse the pane to zero size and nudge the node. The ID still has an override, so the nudge mutates the pose through the previous drag's camera even though a fresh cast cannot run.
- evidence: read
- severity: low
- size: design
- cause: node IDs stand in for preview ownership
- confidence: sure

## Files read

packages/kernel3d/src/composePose3.ts
packages/kernel3d/src/createCameraDep.ts
packages/kernel3d/src/deps.ts
packages/kernel3d/src/ground.ts
packages/kernel3d/src/icons.gen.ts
packages/kernel3d/src/icons.table.ts
packages/kernel3d/src/index.ts
packages/kernel3d/src/insert.ts
packages/kernel3d/src/kitSettings.ts
packages/kernel3d/src/lines/cover.ts
packages/kernel3d/src/lines/head.ts
<!-- done: 3 findings, files read: 11 -->
