## Resize handle entries expose writable fields that throw on assignment
- where: packages/core/src/interactions/gestures/resizeHandles.ts:53 (RESIZE_HANDLE_ANCHORS)
- scenario: A TypeScript consumer building a custom resize affordance assigns a custom discriminator to an entry returned by resizeHandlesFor, or shallow-copies the entry and changes its anchor.x. Both operations typecheck. The first writes to the frozen entry and the second writes to the shared frozen anchor, so both throw in an ES module. The public types should require a mutable copy of the fields being customized.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: readonly array with mutable entry and anchor types
- confidence: sure

## Automatic origin translation drops metadata from tagged rectangle poses
- where: packages/core/src/interactions/gestures/shared/originProjection.ts:34 (AUTO_ORIGIN_PROJECTION.translate)
- scenario: A snap strategy translates a rect pose with kind: 'rect', ordinary bounds, and a rotation field. It dispatches to translatePath, whose rect branch creates a new five-field object. The returned pose loses rotation, although the projection promises to translate the pose and the plain rect branch preserves rotation.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: tagged rectangle translation reconstructs only base path fields
- confidence: sure

## A polygon discriminator overrides a valid x/y origin
- where: packages/core/src/interactions/gestures/shared/originProjection.ts:26 (AUTO_ORIGIN_PROJECTION.getOrigin)
- scenario: A custom bounds-based polygon pose stores x/y/width/height plus kind: 'polygon' and vertices, with a custom pose descriptor. It qualifies for the default snapBackOrDelete overload for x/y poses. On release, getOrigin treats the discriminator alone as proof that the pose is a packed geom Path and passes it to boundsOfPath, although it has no commands or coords. The behavior should read the valid x/y origin and decide the release.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/autoPoseDescriptor.ts, packages/core/src/interactions/gestures/shared/originProjection.ts
- size: function
- cause: path detection checks the discriminator alone
- confidence: sure

## Settlement documentation excludes callbacks that the lifecycle invokes
- where: packages/core/src/interactions/gestures/types.ts:124 (ActionBehavior.onSettled)
- scenario: A clone behavior declares onEnd to abort and onSettled to observe the result, with no onStart. Settlement calls onSettled(false) even though no onStart ran, as covered by clone.behaviors.test.ts. The public lifecycle contract should say that these behaviors also receive settlement.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: settlement documentation conflates entering the lifecycle with having an onStart callback
- confidence: sure

## Insert behaviors can receive an undefined adapter through a required field
- where: packages/core/src/interactions/gestures/types.ts:82 (GestureContext.adapter)
- scenario: An insert behavior calls ctx.adapter.getChildren(null) to inspect sibling nodes at start. This typechecks without a presence check, but the supported insert-dep-only invocation has no scene. Insert session construction explicitly assigns undefined in that case, so starting the drag throws. The insert context must expose that the adapter can be absent.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/insert/session.ts
- size: design
- cause: a shared context type requires an adapter for a scene-optional action
- confidence: sure

## Resize constraints are told the origin maps contain a pose for every dragged id
- where: packages/core/src/interactions/gestures/types.ts:31 (GestureContext.origin)
- scenario: A constraint on a two-node resize follows the documented per-id map and looks up the second dragged id to derive a minimum size from its initial width. The resize context initializes origin and current with one entry keyed by the first id, carrying the rule bounds rather than a pose for each id. The lookup fails, and the contract gives the constraint no indication that it should read a single rule box.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: shared context documentation describes per-node maps without the resize exception
- confidence: sure

## Files read
packages/core/src/interactions/gestures/resizeHandles.ts
packages/core/src/interactions/gestures/shared/index.ts
packages/core/src/interactions/gestures/shared/originProjection.ts
packages/core/src/interactions/gestures/shared/screenTolerance.ts
packages/core/src/interactions/gestures/spec.ts
packages/core/src/interactions/gestures/types.ts
<!-- done: 6 findings, files read: 6 -->
