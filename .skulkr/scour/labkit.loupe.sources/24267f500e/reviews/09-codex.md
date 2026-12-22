## A failed initial redraw leaves the canvas hold recorded without a reader
- where: packages/labkit/src/loupe/sources/canvasHold.ts:34 (hold)
- scenario: A captured WebGL source uses the documented requestRedraw callback. If its initial draw throws while a resource is unavailable, CanvasSource.retain rolls back its reader count, but hold keeps its placeholder. A subsequent sample or capture within the hold window sees the same source and skips retain, so the producer still has zero readers and drops captures even after drawing recovers.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/pixelSource.ts
- size: function
- cause: hold and attachment count lack rollback
- confidence: sure

## Adding a subscriber can hide a source transition from existing listeners
- where: packages/labkit/src/loupe/sources/relay.ts:33 (subscribe)
- scenario: A still lens listens to a canvas getter that initially returns null. The getter begins returning a raw 2D canvas, and a second listener subscribes before the host refresh. Subscribe binds the canvas without notifying the original listener. Refresh then sees the same owner and stays silent. A raw 2D canvas read directly need never emit a frame event to correct the original listener's stale availability.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscription consumes an owner change without emitting
- confidence: sure

## A scene source reports availability while its host is missing
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:91 (createSceneSource)
- scenario: A scene spec is ready while the documented host getter still returns null, with Pixels available as a fallback. The Live source wins resolution because status checks only the spec. Its portal renders nothing until there is a host, leaving the lens blank despite the available fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: status and rendering use different readiness checks
- confidence: sure

## Replacing a canvas attachment leaves the previous canvas painting into the slot
- where: packages/labkit/src/loupe/sources/frameCell.ts:22 (attachFrameCell)
- scenario: Attach a Pixels or Stack source to a slot and attach the next request to that same slot before disposing the old handle. Both canvases remain mounted and both keep painting, with the old request continuing to draw even if the new handle is detached. The equivalent replacement on a RenderSource gives the slot a single owner and makes old handles inert.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/sources/pixelSource.ts, packages/labkit/src/loupe/sources/stackSource.ts
- size: design
- cause: canvas attachment lifetime is keyed only to its handle
- confidence: sure

## A pixel source can pass normal lens resolution with its required capture method missing
- where: packages/labkit/src/loupe/sources/lensSource.ts:59 (LensSource)
- scenario: An implementer provides a LensSource with produces set to pixels, returns true from status, and implements attach. The object typechecks with capture omitted despite the documented requirement. Normal lens resolution selects it while Difference and Pixel grid reject that same source as having no capture.
- evidence: read
- severity: low
- fix:
- size: design
- cause: optional capture is independent of the produces discriminant
- confidence: sure

## Files read

packages/labkit/src/loupe/sources/canvasHold.ts
packages/labkit/src/loupe/sources/captureRect.ts
packages/labkit/src/loupe/sources/frameCell.ts
packages/labkit/src/loupe/sources/lensSource.ts
packages/labkit/src/loupe/sources/pixelSource.ts
packages/labkit/src/loupe/sources/relay.ts
packages/labkit/src/loupe/sources/renderSource.tsx
packages/labkit/src/loupe/sources/sampling.ts
packages/labkit/src/loupe/sources/sceneSource.tsx
packages/labkit/src/loupe/sources/stackSource.ts
packages/labkit/src/loupe/sources/useFrameSchedule.ts

<!-- done: 5 findings, files read: 11 -->
