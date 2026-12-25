## A drawable backdrop stays native when an eraser needs its pixels
- where: packages/p-touch/src/lbx/writeLbx.ts:135 (collect), packages/p-touch/src/lbx/writeLbx.ts:238 (settle)
- scenario: Draw an editable solid rectangle, then a destination-out group cutting a hole through it. With the rasterizer supplied by sceneToLbx, the exporter reports the unsupported composite and renders the eraser on clear pixels, leaving the rectangle intact. Both operations can be represented faithfully together in a raster image because the rectangle came from a renderable path command.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: parsing native objects before resolving backdrop dependencies
- confidence: sure

## Fixed-length export sends rectangles crossing the leading edge through the raster-only path
- where: packages/p-touch/src/lbx/writeLbx.ts:185 (collect)
- scenario: Use writeLbx without a raster hook for a fixed-length page with a solid rectangle at x = -1 extending into the label. A native rectangle at that position is representable, and a carried rectangle at the same position is accepted. The mapped rectangle is skipped because withinLength still checks the lower endpoint when the upper endpoint is Infinity. Moving the same shape across the trailing edge leaves it editable.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: unconditional lower endpoint check with an auto-length sentinel
- confidence: sure

## A carrier's own group transform and opacity are ignored
- where: packages/p-touch/src/lbx/writeLbx.ts:144 (collect)
- scenario: Narrow the DrawCommand returned by lbxObjectsCommand to kind group, then spread it into a group with a translation or alpha = 0. This preserves the carrier symbol and is valid against GroupDrawCommand. The file writes the object at its original coordinates and full opacity because the carrier branch runs before group state is applied. Wrapping the same command in a parent with these fields applies them.
- evidence: read
- severity: low
- fix: packages/p-touch/src/lbx/carried.ts
- size: function
- cause: carrier short-circuit precedes group state
- confidence: sure

## An explicit default trim turns a fully drawn stroke into a raster requirement
- where: packages/p-touch/src/lbx/coverage.ts:17 (STROKE)
- scenario: Export a solid rectangle whose stroke has trim: { start: 0 }, for example after setting the start control to its initial value. The renderer defaults the omitted end to 1 and draws the full outline. LBX accepts { start: 0, end: 1 } as an editable rectangle but rejects the equivalent partial record and skips it if no rasterize callback was supplied.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: omitted trim endpoints compared before applying defaults
- confidence: sure

## The carrier bounds reject a butt-capped line that fits the clip exactly
- where: packages/p-touch/src/lbx/shapes.ts:106 (inkBox)
- scenario: A horizontal carrier line from (0, 10) to (40, 10) with a solid 2-point pen and the SQUARE ends used for butt caps fits a clip from x = 0 to x = 40 with plenty of vertical room. inkBox extends both ends by one point along x, so collect rejects the entire carrier and the line disappears. The same overestimate rejects the line at the leading edge of an auto-length label.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: isotropic end padding for butt caps
- confidence: sure

## The text round-trip comparator drops paragraph placement and strikeout
- where: packages/p-touch/src/pbt.fixture.ts:111 (shape)
- scenario: The writeLbx property compares parsed and authored text through shape(). If serialization or parsing changes a bottom-aligned label to top-aligned or drops its strikeout, both sides still project to the same values. Include those fields, and generate non-default values in textBox, to check that the claimed round trip preserves them.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: incomplete text normalization and fixture coverage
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

<!-- done: 6 findings, files read: 11 -->
