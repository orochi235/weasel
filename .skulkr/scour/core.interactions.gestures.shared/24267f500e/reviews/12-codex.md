## Automatic and explicit path projections snap a flipped rectangle from opposite edges
- where: packages/core/src/interactions/gestures/shared/originProjection.ts:35 (AUTO_ORIGIN_PROJECTION.getOrigin)
- scenario: A Path scene contains a RectPath at x=23 with width=-10, as can result from resizing through the opposite edge. The default origin probe reports x=23 because the path has top-level x/y. The explicit pathOriginProjection reports x=13 because it uses boundsOfPath. Switching from the explicit projection to the advertised automatic path support changes which edge the grid snaps, even though the path and grid are unchanged.
- evidence: read
- severity: medium
- size: function
- cause: rect fast path shadows normalized Path bounds
- confidence: sure

## The rectangle projection erases the input pose type in its return signature
- where: packages/core/src/interactions/gestures/shared/originProjection.ts:15 (RECT_ORIGIN_PROJECTION)
- scenario: A consumer translating a Bounds pose with the built-in projection can pass it into translate, but cannot assign the result back to Bounds or use the projection as an OriginProjection<Bounds>. The declared return omits width and height even though the implementation copies them. The built-in projection's translation should preserve the input subtype in its signature.
- evidence: read
- severity: low
- size: design
- cause: fixed base-shape return type for a shape-preserving translation
- confidence: sure

## Clone and lasso behavior types accept a commit option their actions ignore
- where: packages/core/src/interactions/gestures/types.ts:46 (ActionBehavior.defaultTransient)
- scenario: A typed CloneBehavior can set defaultTransient: true and commit copies through the normal clone binding. Clone still records its ordinary undo entry. A LassoSelectBehavior also accepts the option, as the built-in selectFromLasso demonstrates, but lasso is already transient independently of the flag. The behavior types should expose the option only where an action reads it.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts, packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.test.ts, docs/guide/content/reference/05-input/08-behaviors.md
- size: design
- cause: unconditional shared commit option
- confidence: sure

## Files read

packages/core/src/interactions/gestures/resizeHandles.ts
packages/core/src/interactions/gestures/shared/dragScratch.ts
packages/core/src/interactions/gestures/shared/index.ts
packages/core/src/interactions/gestures/shared/originProjection.ts
packages/core/src/interactions/gestures/shared/screenTolerance.ts
packages/core/src/interactions/gestures/spec.ts
packages/core/src/interactions/gestures/types.ts
<!-- done: 3 findings, files read: 7 -->
