## The subscription contract promises notifications for fallback changes that it deliberately skips
- where: packages/cursor/src/paintedCursorState.ts:65 (PaintedCursorState.subscribe)
- scenario: A custom surface follows the subscription comment and caches the frame from current(), including the fallback it may need. Replace an active override with the same glyph and geometry and change its fallback from 'crosshair' to 'wait'. A fresh current() reports 'wait' while the subscriber still has 'crosshair'. The test explicitly pins skipping redraw for fallback-only changes, so the public contract should state that restriction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drawing equality used for frame notifications
- confidence: sure

## A pointer reader can return a frame after withdrawing its pointer or cursor
- where: packages/cursor/src/paintedCursorState.ts:152 (current)
- scenario: A custom surface installs a lazy setPointerFrom reader that maps its last point and detects during that read that the surface was detached. It calls clearPointer() to withdraw the mapping, then returns the point it calculated. The outer current() still returns that point with the cursor it captured before the read. A synchronous subscriber can see null from the withdrawal and then have the outer stale frame painted over it. The withdrawn pointer should produce no frame.
- evidence: read
- severity: low
- fix:
- size: function
- cause: state captured across a caller callback
- confidence: sure

## Files read

packages/cursor/src/glyphs.ts
packages/cursor/src/index.ts
packages/cursor/src/mark.ts
packages/cursor/src/paint.ts
packages/cursor/src/paintedCursorState.ts
packages/cursor/src/path.ts
packages/cursor/src/pbt.fixture.ts
packages/cursor/src/registry.ts
packages/cursor/src/resolve.ts
packages/cursor/src/types.ts

<!-- done: 2 findings, files read: 10 -->
