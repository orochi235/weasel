## A paint loader that rejects without a reason makes warmPaintKinds resolve
- where: packages/renderer/src/paintKinds.ts:282 (waitForKinds)
- scenario: A loader wraps an aborted operation with a bare reject(), leaving the kind unregistered. The rejection handler calls finish(undefined), which resolves warmPaintKinds, so the caller proceeds to a first frame that draws the paint blank despite the documented rejection on failure.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: undefined doubles as the success sentinel
- confidence: sure

## A hidden fallback can surface without its shader after the override is disposed
- where: packages/renderer/src/paintKinds.ts:103 (registerPaintDrawKind)
- scenario: Register an override, then a fallback for the same kind with an inline shader under a different program id. The fallback skips program registration while hidden. Another kind can claim that program id with different source. Disposing the override promotes the fallback and releases the override's programs before holdPrograms throws, leaving the fallback live with the other kind's shader under its declared id.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: hidden program conflicts are discovered after the kind stack changes
- confidence: sure

## A malformed later WGSL program leaves earlier programs from a failed kind registration installed
- where: packages/renderer/src/paintKinds.ts:49 (holdPrograms)
- scenario: Register a kind with two previously unused program ids. The first is valid and the second supplies both a whole WGSL module and a separate vertex stage, which assemblePaintWgsl rejects. The preflight skips assembly for unused ids. The install loop registers the first program before hitting the error, then the caller rolls back the kind without any recorded release for the first program.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: shader assembly can throw after registry writes begin
- confidence: sure

## Inline WGSL paints are treated as reading raw fragment position even when they never do
- where: packages/renderer/src/paintedBounds.ts:172 (paintReadsRawPosition)
- scenario: Register an inline WGSL paint whose fragment reads only in.world. The shader registry lookup returns the assembled module, whose generated fragment entry takes PaintVaryings with a builtin position member. wgslRawFragPosition sees the generated entry and treats that member as a read. A retained group using the paint therefore always bypasses retention, and glyphs using it allocate scratch space extending to their buffer offset even when a glyph-sized region would suffice.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKinds.ts
- size: design
- cause: generated entry-point signature is analyzed as author shader code
- confidence: sure

## Path paint bounds ignore custom vertex displacement
- where: packages/renderer/src/paintedBounds.ts:272 (paintedBox)
- scenario: Register a paint whose supplied vertex stage offsets its position 20 CSS pixels to render an offset silhouette. A path just outside a dirty rectangle can paint inside it, but cullDrawCommands drops the path using its unshifted control hull. Retained and effects surfaces can also crop the shifted geometry. Standalone shader bounds already return an unknown bound for a custom vertex stage.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cullDrawCommands.ts
- size: design
- cause: path bounds ignore the active paint program's vertex stage
- confidence: sure

## Alternating wide and tall glyph regions recreate scratch targets indefinitely
- where: packages/renderer/src/paintScratch.ts:37 (PaintScratch.acquire)
- scenario: A frame draws a wide single line and a tall narrow block using registered paints, requesting 2048 × 64 and 64 × 2048 scratch regions. The waste cutoff resets both dimensions on every switch, so the same frame on every redraw deletes and creates GPU targets even after both sizes have already been seen. This breaks the documented reuse across differently sized text groups.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: one scratch slot for incompatible aspect ratios
- confidence: sure

## Repeated editor lookups accumulate subscriptions during one pending paint load
- where: packages/renderer/src/paintKinds.ts:275 (waitForKinds)
- scenario: Open an editor using a lazy kind while its module request stalls. Each missing getPaintKind lookup calls warmPaintKinds for the same id. startLoad shares the import, but every waitForKinds call adds two registry subscriptions and a promise handler with its own state until the load settles. Repeated lookups can grow the number of retained waiters and the work per registry notification for a single pending kind.
- evidence: read
- severity: low
- fix: packages/paint-kinds/src/paintKinds.ts
- size: function
- cause: fire-and-forget lookups repeatedly create independent readiness waits
- confidence: sure

## Files read

packages/renderer/src/paintKindTypes.ts
packages/renderer/src/paintKinds.ts
packages/renderer/src/paintResources.ts
packages/renderer/src/paintScratch.ts
packages/renderer/src/paintToLocalUnits.ts
packages/renderer/src/paintedBounds.ts
packages/renderer/src/patterns-builtin.ts
packages/renderer/src/patterns/commandPaint.ts
packages/renderer/src/patterns/imagePatternId.ts
packages/renderer/src/patterns/index.ts
packages/renderer/src/patterns/patterns-builtin.ts

<!-- done: 7 findings, files read: 11 -->
