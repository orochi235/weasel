## An opaque line can leave the translucent coverage bit set
- where: packages/kernel3d/src/lines/cover.ts:100 (drawLineSpans)
- scenario: A WebGL2 host enters with the low stencil bit clear and stencil configured to increment on depth pass, as in a stencil counting pass. An opaque span runs under that state and writes the low bit. A later translucent span only replaces and clears the bit where it draws, leaving the opaque-only pixels marked despite the line pass's clear-on-return contract. On a subsequent draw those marks can also interfere with a host using the bit as scratch.
- evidence: read
- severity: medium
- size: function
- cause: opaque draws can write the reserved bit through the restored host mask
- confidence: sure

## A rotated nested group lets its children escape a flattened ancestor
- where: packages/kernel3d/src/composePose3.ts:37 (POSE3_COMPOSITION.compose)
- scenario: Scale a root group to zero on X, put a child group at its origin rotated 90 degrees around Z, and put a mark one local Y unit from the child group's origin. The scene folds root down. The child group inherits the zero X scale but keeps its Z rotation, so its still-live Y axis now points along world X and the mark lands at world X = -1. A collapsed X frame should keep the whole subtree on world X = 0.
- evidence: read
- severity: medium
- size: design
- cause: the collapsed scale component is carried into the rotated child's local axes
- confidence: sure

## Batched camera input loses earlier deltas when viewport reads return camera copies
- where: packages/kernel3d/src/createCameraDep.ts:40 (createCameraDep.get)
- scenario: A host reads its rendered camera by returning a camera snapshot from viewport(), and its set callback publishes the new camera on the next render. Send two wheel events before that render. The second get sees a fresh copy of the same rendered camera, clears the pending write and computes its dolly from the old distance, so only one wheel delta takes effect.
- evidence: read
- severity: medium
- size: design
- cause: pending camera reconciliation uses snapshot identity as a publication signal
- confidence: sure

## Viewport fallback loses the first valid drag sample
- where: packages/kernel3d/src/deps.ts:53 (createCastableViewportReader)
- scenario: Drag an object in a valid pane and let the pane collapse after the first motion sample. The move computes that sample before publishing its first pose override, so the cached viewport has an empty held list. The next sample sees the active override but rejects the fallback because the saved list was empty. translate returns the committed pose and the preview jumps back instead of continuing through the last valid camera.
- evidence: read
- severity: medium
- size: design
- cause: viewport ownership is inferred before the move publishes its first override
- confidence: sure

## A node insert accepts a viewport-only world and throws during setup
- where: packages/kernel3d/src/insert.ts:77 (InsertOptions)
- scenario: Reuse the viewport-only world accepted by the mint form, and switch to the node factory form to have the dep own the undo batch. The declaration accepts the call with no scene, then createInsert3dDep throws immediately. The node variant should require a scene in its world so this migration fails at type checking.
- evidence: read
- severity: low
- size: design
- cause: both insert variants share a world with an optional scene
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

<!-- done: 5 findings, files read: 11 -->
