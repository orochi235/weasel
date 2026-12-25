## Backdrop-dependent groups lose access to preceding editable objects
- where: packages/p-touch/src/lbx/writeLbx.ts:138 (collect)
- scenario: A solid rectangle followed by a destination-out group that cuts a hole in it → the rectangle stays editable and the eraser runs against a clear image, leaving the rectangle intact. A raster hook could preserve the hole by drawing the affected backdrop and eraser together.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: raster runs split at native objects regardless of backdrop dependencies
- confidence: sure

## A raster image can extend beyond the requested auto-length boundary
- where: packages/p-touch/src/lbx/writeLbx.ts:226 (rasterObject)
- scenario: A 20.3 pt auto-length label at the default 180 dpi with translucent artwork crossing its right edge → core rounds the raster to 51 dots and an occupied last column places the image edge at 20.4 pt. The image bypasses the native-object length check and can grow the fitted label past 20.3 pt.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: rounded raster dimensions used as physical extents without enforcing page bounds
- confidence: sure

## Butt-capped lines at a label edge are unnecessarily rasterized or omitted
- where: packages/p-touch/src/lbx/shapes.ts:106 (inkBox)
- scenario: On an auto-length 100 pt label, a horizontal butt-capped rule from x=5 to x=100 with a 2 pt stroke ends exactly at x=100 → the bounds check instead sees x=101 and rasterizes the rule, or drops it when no raster hook is supplied.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: isotropic endpoint padding ignores cap style and segment direction
- confidence: sure

## Fully transparent groups still require a raster hook
- where: packages/p-touch/src/lbx/writeLbx.ts:179 (collect)
- scenario: A caller exports a label with an ordinary solid rectangle in an alpha-zero group using writeLbx without a raster hook → the stroke or fill mapper rejects the opacity and the writer reports missing raster support for an invisible rectangle. With a hook it renders a blank image unnecessarily. Carried objects under the same alpha are already discarded without a skip.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: missing zero-opacity handling for ordinary source-over paths
- confidence: sure

## The property-test projection drops text and rectangle fields
- where: packages/p-touch/src/pbt.fixture.ts:108 (shape)
- scenario: An editable text round trip changes vertical alignment or loses strikethrough, or a rectangle round trip changes its shape tag → the projected before and after objects compare equal even though those fields affect what is drawn.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: incomplete round-trip projection and generated field coverage
- confidence: sure

## Files read

packages/p-touch/src/index.ts
packages/p-touch/src/lbx/carried.ts
packages/p-touch/src/lbx/coverage.ts
packages/p-touch/src/lbx/sceneLbx.ts
packages/p-touch/src/lbx/shapes.ts
packages/p-touch/src/lbx/style.ts
packages/p-touch/src/lbx/writeLbx.ts
packages/p-touch/src/pbt.fixture.ts
packages/p-touch/src/print.ts
packages/p-touch/src/render.ts
packages/p-touch/src/tape.ts

<!-- done: 5 findings, files read: 11 -->
