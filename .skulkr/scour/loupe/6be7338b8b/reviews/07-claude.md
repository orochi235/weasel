# Findings: loupe

No defects I would defend to a fixer. Every path I traced either behaves as its doc says, or the doc already rules
the behavior (a stale pinned color is what `resample()` is for, `sample` dropping alpha is documented as `#rrggbb`,
and a bare canvas becomes captured on its first `capture()`).

## Files read
packages/loupe/src/actionParamSchema.ts
packages/loupe/src/actions.ts
packages/loupe/src/aim.ts
packages/loupe/src/canvasSource.ts
packages/loupe/src/eyedropper.ts
packages/loupe/src/geometry.ts
packages/loupe/src/index.ts
packages/loupe/src/model.ts
packages/loupe/src/pbt.fixture.ts
packages/loupe/src/sampler.ts
packages/loupe/src/zoomStops.ts

<!-- done: 0 findings, files read: 11 -->
