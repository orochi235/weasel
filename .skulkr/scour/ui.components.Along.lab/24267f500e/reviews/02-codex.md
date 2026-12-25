## Along makes ordinary child controls unclickable
- where: packages/ui/src/components/Along/Along.module.css:4 (.along)
- scenario: Render a native button inside Along. It inherits pointer-events: none and a mouse click passes through it, although Along documents that controls that do not follow the shape behave as they do outside Along. The overlay should pass through empty space while the button remains clickable.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: overlay hit-test exclusion inherits into arbitrary children
- confidence: sure

## A full-turn span can produce an almost zero-length track
- where: packages/ui/src/components/Along/arcInBox.ts:12 (arcInBox)
- scenario: Set at to 180.1 and span to '360deg' on a clockwise arc. The wrapped start is approximately 0.09999999999999432 and the wrapped end approximately 0.10000000000002274. arcShape treats the tiny positive difference as the sweep of an open arc. The requested track should be a closed circle with its seam opposite at.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: independently rounded full-turn endpoints
- confidence: sure

## SVG controls in a same-origin iframe lose rotated pointer mapping
- where: packages/ui/src/components/Along/boxPoint.ts:10 (boxPoint)
- scenario: Portal a curved Slider from the main window into a same-origin iframe, as the UI package supports for its overlays, and rotate an ancestor in the iframe. The slider's SVG band belongs to the iframe's realm and fails the main window's instanceof check. Drag coordinates use the axis-aligned bounding box fallback and map to the wrong point on the track. They should use the band's inverse screen matrix.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: SVG detection uses the caller's realm
- confidence: sure

## CurvedLabel retains stale bidi order after engine registration changes
- where: packages/ui/src/components/Along/CurvedLabel.tsx:39 (CurvedLabel)
- scenario: Mount a Hebrew label before registering an engine, then register bidi and rerender the label with a new offset. The render reuses the fallback logical order because the text and CSS direction match the previous render. It should use the current engine for bidi ordering and mirroring. Removing or replacing a registered engine leaves the same stale result.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bidi engine omitted from memo dependencies
- confidence: sure

## Files read

packages/ui/src/components/Along/Along.module.css
packages/ui/src/components/Along/Along.stories.module.css
packages/ui/src/components/Along/Along.stories.tsx
packages/ui/src/components/Along/Along.tsx
packages/ui/src/components/Along/CurvedLabel.module.css
packages/ui/src/components/Along/CurvedLabel.stories.module.css
packages/ui/src/components/Along/CurvedLabel.stories.tsx
packages/ui/src/components/Along/CurvedLabel.tsx
packages/ui/src/components/Along/alongContext.ts
packages/ui/src/components/Along/arcInBox.ts
packages/ui/src/components/Along/boxPoint.ts
packages/ui/src/components/Along/index.ts
packages/ui/src/components/Along/layoutWidth.ts

<!-- done: 4 findings, files read: 13 -->
