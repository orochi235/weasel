## Clone behaviors accept a transient commit preference that the action ignores
- where: packages/core/src/interactions/gestures/types.ts:353 (CloneBehavior)
- scenario: A consumer supplies a clone behavior with `defaultTransient: true` and Alt-drags a selected shape. The clone lands with an undo entry. The behavior type should reject this option if clone commits are always tracked.
- evidence: read
- severity: low
- size: design
- cause: shared behavior type exposes a policy clone never reads
- confidence: sure

## A path-only origin projection typechecks on a mixed scene and throws when a plain rectangle is dragged
- where: packages/core/src/interactions/gestures/shared/originProjection.ts:9 (OriginProjection)
- scenario: Set `SceneCanvas.snap.originProjection` to the exported `pathOriginProjection` in a canvas containing geom paths and plain `{x, y, width, height}` poses. The assignment passes because interface method parameters are bivariant. Drag a plain rectangle and the origin probe calls `boundsOfPath` with a pose lacking a Path discriminator and command data. The projection contract should require a handler that accepts every pose the canvas will pass.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/snap.ts, packages/core/src/domains/snap/types.ts, packages/core/src/domains/snap/sceneSession2d.ts, packages/core/src/domains/snap/sceneReads.ts
- size: design
- cause: bivariant projection parameters at the canvas boundary
- confidence: sure

## Files read

packages/core/src/interactions/gestures/resizeHandles.ts
packages/core/src/interactions/gestures/shared/dragScratch.ts
packages/core/src/interactions/gestures/shared/index.ts
packages/core/src/interactions/gestures/shared/originProjection.ts
packages/core/src/interactions/gestures/shared/screenTolerance.ts
packages/core/src/interactions/gestures/spec.ts
packages/core/src/interactions/gestures/types.ts

<!-- done: 2 findings, files read: 7 -->
