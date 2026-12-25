## Hidden paint produces skipped commands when no rasterizer is installed
- where: packages/p-touch/src/lbx/writeLbx.ts:177 (collect)
- scenario: Call lbxConfig without a rasterizer for a filled rectangle under an alpha 0 group, such as a scene item faded out of view. fillColor rejects the effective opacity, so the hidden rectangle is reported as omitted. The same hidden group around a carrier yields no object and no skip. Fully hidden paint should require no fallback.
- evidence: read
- severity: low
- size: function
- cause: opacity-zero handling is confined to carried objects
- confidence: sure

## Raster fallback can extend beyond the auto-length limit checked for native objects
- where: packages/p-touch/src/lbx/writeLbx.ts:226 (rasterObject)
- scenario: Export an auto-length label 100.3 points long at 180 DPI with a gradient filling it to the right edge. The command rasterizer rounds 250.75 to 251 pixels. Ink in the last column produces an image ending at 100.4 points. Native objects ending there are excluded specifically to keep P-touch from extending the label, but the image bypasses that constraint.
- evidence: read
- severity: medium
- size: function
- cause: rounded raster extent is written without applying the label boundary
- confidence: sure

## A carried butt-cap line flush with a clip is incorrectly dropped
- where: packages/p-touch/src/lbx/shapes.ts:106 (inkBox)
- scenario: Carry a horizontal line with SQUARE (butt) ends and a 2-point solid pen from (0, 5) to (10, 5) inside a rectangular clip from (0, 0) to (10, 10). The line's ink ends at x=0 and x=10, but inkBox applies the half-width along x as well, so insideClips rejects the entire line.
- evidence: read
- severity: medium
- size: function
- cause: isotropic endpoint expansion ignores cap and tangent
- confidence: sure

## A carried line with default pen width can cross a clip
- where: packages/p-touch/src/lbx/shapes.ts:102 (inkBox)
- scenario: Carry a horizontal line at y=0.1 with a SOLID pen and omit both optional pen widths. A rectangular clip starting at y=0 admits it because inkBox uses zero for the width. The LBX serializer writes a 0.5-point pen, which puts ink below y=0 and outside the clip.
- evidence: read
- severity: medium
- size: line
- cause: bounds and serialization use different pen defaults
- confidence: sure

## The printable band can extend beyond the scene's tape when the printer has a different cassette
- where: packages/p-touch/src/render.ts:25 (printableBand)
- scenario: Follow the printing example with its 12 mm tape while queryMedia returns the loaded 24 mm cassette. The larger printable-dot count makes the source rect taller than the scene tape and moves its top above the label. Content on neighboring parts of the scene can then appear in the print. The render needs a matched tape and media geometry before computing the source rect.
- evidence: read
- severity: medium
- size: function
- cause: the scene width and printer dot count come from independent cassette selections
- confidence: sure

## The text round-trip oracle ignores vertical alignment and strikeout
- where: packages/p-touch/src/pbt.fixture.ts:114 (shape)
- scenario: A native text object with TOP alignment becomes CENTER when a writer regression drops the alignment. The read-back test compares both objects through shape, which projects neither verticalAlignment nor strikeout, so it passes despite the changed placement. The text generator supplies TOP already, making this observable with the existing cases if the oracle checks the field.
- evidence: read
- severity: low
- size: line
- cause: the round-trip projection omits visible text fields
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
