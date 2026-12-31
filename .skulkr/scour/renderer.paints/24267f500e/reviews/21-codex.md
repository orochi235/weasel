## Disposing a paint override can expose a fallback whose shaders failed to register
- where: packages/renderer/src/paintKinds.ts:107 (registerPaintDrawKind)
- scenario: Register a paint kind override, then register a fallback for its id declaring shader P. While the fallback is hidden, another kind can register P with different source. Disposing the override exposes the fallback in the kind registry before holdPrograms detects the conflict and throws. A subsequent lookup sees the fallback and can bind the other kind's P. The conflict should leave the original kind in place or be rejected before the conflicting registration can enter the stack.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deferred program validation after kind removal
- confidence: sure

## A lazy paint load can report success after rejecting
- where: packages/renderer/src/paintKinds.ts:282 (waitForKinds)
- scenario: An async loader wraps a callback that signals failure with a bare rejection. Its kind never registers. failed logs and rethrows undefined, the waiter calls finish(undefined), and warmPaintKinds resolves. A failed load should reject the warm-up promise.
- evidence: read
- severity: low
- fix:
- size: function
- cause: undefined doubles as a success sentinel
- confidence: sure

## A failed paint registration can leave its earlier shader programs registered
- where: packages/renderer/src/paintKinds.ts:50 (holdPrograms)
- scenario: A kind declares two fresh program ids. The first has valid source, and the second pairs a whole WGSL module with a separate vertex stage. With fresh ids the preflight skips paintProgramSource. The registration loop publishes the first shader and then throws while assembling the second. The kind is rolled back, but the first shader remains in the global registry without a disposer, so a corrected retry with different source can conflict with it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source assembly runs after publication begins
- confidence: sure

## Failed warm-ups accumulate handlers on a shared stalled paint load
- where: packages/renderer/src/paintKinds.ts:303 (waitForKinds)
- scenario: Warm a list containing a stalled import and an import that rejects. Retry the warm-up as a caller would after a failure. Each attempt unsubscribes from the registries, but adds a pair of promise handlers on the same stalled load, which the registered loader keeps alive. Those handlers capture the completed wait and its other watched loads. Repeated attempts accumulate completed waits for as long as the stalled load remains pending.
- evidence: read
- severity: low
- fix:
- size: design
- cause: per-wait promise reactions outlive subscription cleanup
- confidence: sure

## Path bounds omit geometry displaced by a registered paint's vertex shader
- where: packages/renderer/src/paintedBounds.ts:272 (paintedBox)
- scenario: A registered path-fill paint uses its documented custom vertex stage to offset a mesh. Put the original rectangle just outside the viewport and offset the vertices into view. The path draw uses the custom stage, but cullDrawCommands drops the command by the original rectangle. An effects or retained group can likewise size its buffer from the original rectangle and clip the displaced pixels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cullDrawCommands.ts
- size: design
- cause: path bounds assume the built-in vertex transform
- confidence: sure

## A whole WGSL module hides a raw position input behind a type alias
- where: packages/renderer/src/paintedBounds.ts:150 (wgslRawFragPosition)
- scenario: Use a whole WGSL paint module with a fragment input struct containing `@builtin(position) pixel: vec4f`, add `alias Input = FragmentInputs;`, and give the fragment an `in: Input` parameter. The fragment colors by `in.pixel.x`. The position reader only searches for a struct named Input, so it classifies the shader as safe to move into an offset scratch target or a retained group. The pixels then depend on the offscreen target's origin and the stripes shift.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslEntries.ts
- size: function
- cause: position reflection does not resolve input type aliases
- confidence: sure

## A stale loader rejection can fail a warm-up after direct registration
- where: packages/renderer/src/paintKinds.ts:310 (waitForKinds)
- scenario: Start warming a kind with an in-flight import. After its rejection is processed by startLoad but before the waiter's rejection handler runs, register the kind directly. The rejection handler still sees the same loader and promise and rejects without checking whether the kind is now ready. This contradicts the documented direct-registration behavior and can fail a caller whose next frame could already draw the kind.
- evidence: read
- severity: low
- fix:
- size: line
- cause: failure handler ignores current readiness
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
