## A Pixels capture still in flight for a key the lens has moved off overwrites the fresh shot it moved back to
- where: packages/forge/src/shell/loupe/pixelsLens.ts:113 (attachPixelsLens, run)
- scenario: the lens holds a fresh shot of A; the reticle moves to B, rests, and capture B starts; the reticle moves back to A before B answers, so `measure` finds A fresh, sets `wanted = A` and paints it. Capture B then answers: `pending === token` and the revision is unchanged, so `shared.keep(side, B)` replaces (and closes) A's fresh shot, and the `measure()` that follows finds A stale but returns early (`wanted.key === key && pending !== null`, since `finally` has not cleared `pending` yet). The side now holds a shot of a key nobody wants, the next measure (a factor change, a resize, Difference's `capture`) has to capture A again, and in the meantime the canvas cannot repaint A. `run` should drop a bitmap whose `target.key` is no longer `wanted?.key` rather than keep it.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsLens.ts
- size: line
- cause: run keeps a capture without checking it is still wanted
- confidence: likely

## A custom comparison with DPR 0 is named "As it is" but captured at the clamped minimum DPR
- where: packages/forge/src/shell/loupe/conditions.ts:100 (describeComparison)
- scenario: `{ kind: 'custom', dpr: 0 }`: `describeComparison` tests `c.dpr ?` and omits it (label "As it is"), while `resolveComparison` uses `c.dpr ?? null`, so the capture takes `clamp(0, MIN_DPR, MAX_DPR)` (capturePayload.ts:103) and pixelsSource's label says "Pixels 0×". Three places answer "does this comparison set a DPR" two ways; the lens name and the image disagree.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/loupe/conditions.ts, packages/forge/src/shell/loupe/pixelsSource.ts
- size: line
- cause: truthiness vs nullish test of dpr
- confidence: sure

## A comparison arg holding an object or array is named "Arg x = [object Object]"
- where: packages/forge/src/shell/loupe/conditions.ts:99 (describeComparison)
- scenario: `{ kind: 'custom', args: { 'pos': { x: 1, y: 2 } } }` labels the lens "Arg pos = [object Object]"; config args are often objects or arrays. `String(value)` should be a JSON-ish rendering.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/loupe/conditions.ts
- size: line
- cause: String() on non-primitive arg values
- confidence: sure

## Files read
packages/forge/src/shell/loupe/capturePayload.ts
packages/forge/src/shell/loupe/conditions.ts
packages/forge/src/shell/loupe/frameScroll.ts
packages/forge/src/shell/loupe/liveLenses.ts
packages/forge/src/shell/loupe/liveSource.ts
packages/forge/src/shell/loupe/loupe.css
packages/forge/src/shell/loupe/pixels.fixture.ts
packages/forge/src/shell/loupe/pixelsLens.ts

<!-- done: 3 findings, files read: 8 -->
