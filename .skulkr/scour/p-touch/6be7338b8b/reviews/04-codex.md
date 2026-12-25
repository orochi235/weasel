## One out-of-bounds carried object drops the other carried objects
- where: packages/p-touch/src/lbx/writeLbx.ts:151 (collect)
- scenario: Return lbxObjectsCommand with two barcodes on an auto-length label, one wholly inside and one extending past the end. The every check drops both objects. The in-bounds barcode could still be emitted. The same all-or-nothing loss occurs in the clip check.
- evidence: read
- severity: medium
- size: function
- cause: containment applied to the entire carrier
- confidence: sure

## Carried lines with a taller pen can escape a clip
- where: packages/p-touch/src/lbx/shapes.ts:98 (inkBox)
- scenario: Carry a horizontal bil-lbx line one point below the top of a rectangular clip with widthX 1 and widthY 6. inkBox uses widthX for both axes, so the clip check accepts the line even though the pen extends above the clip. Native line conversion sets both widths equal, but the carrier accepts bil-lbx pens with independent widths.
- evidence: read
- severity: low
- size: function
- cause: line ink bounds ignore vertical pen width
- confidence: likely

## An invisible solid rectangle is treated as lost content
- where: packages/p-touch/src/lbx/style.ts:43 (opaqueHex)
- scenario: Call lbxConfig without a raster hook with a rectangle filled with transparent, or a solid rectangle under a group faded to alpha zero. The mapper returns undefined and the writer reports a skipped command despite there being no ink to export. With sceneToLbx this can also allocate a raster session and require WebGL2 for a label with no visible raster content.
- evidence: read
- severity: low
- fix: packages/p-touch/src/lbx/writeLbx.ts
- size: function
- cause: zero effective opacity follows the partial-opacity branch
- confidence: sure

## Raster fallback can place an image past the auto-length boundary
- where: packages/p-touch/src/lbx/writeLbx.ts:226 (rasterObject)
- scenario: Export an auto-length label 72.3pt long at 180dpi with a gradient extending through the right edge. The core rasterizer rounds 180.75 dots up to 181. If the final column contains ink, the image ends at 72.4pt. Native objects reaching past 72.3pt are rejected or rasterized to avoid growing the label, but the fallback image can itself exceed that boundary.
- evidence: read
- severity: low
- size: function
- cause: rounded raster bounds converted back without enforcing the page edge
- confidence: sure

## The round-trip properties silently discard vertical text alignment
- where: packages/p-touch/src/pbt.fixture.ts:108 (shape)
- scenario: A regression that writes a bottom-aligned text box as top-aligned would pass the object comparisons in both writeLbx property suites, because shape ignores verticalAlignment. The shared text generator also only produces top-aligned boxes, so the property never exercises that setting.
- evidence: read
- severity: low
- size: function
- cause: text generator and round-trip projection omit nondefault vertical alignment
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
