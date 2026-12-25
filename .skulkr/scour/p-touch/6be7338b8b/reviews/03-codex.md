## Native strokes ignore the scene export's screen scale
- where: packages/p-touch/src/lbx/style.ts:78 (plainStroke)
- scenario: Export a solid mitered rectangle with a `{ px: 2 }` stroke through `sceneToLbx` with `pixelRatio: 2`. Native conversion divides by the object scale and multiplies it back, writing a 2pt pen. The pixel plan defines each CSS pixel as two page units, and the raster fallback receives that screen mapping, so the equivalent rasterized pen is 4pt wide.
- evidence: read
- severity: medium
- fix: packages/p-touch/src/lbx/sceneLbx.ts, packages/p-touch/src/lbx/writeLbx.ts, packages/p-touch/src/lbx/shapes.ts
- size: design
- cause: screen transform omitted from native conversion
- confidence: sure

## An eraser cannot erase earlier native objects
- where: packages/p-touch/src/lbx/writeLbx.ts:138 (collect)
- scenario: Export a filled rectangle followed by a destination-out group with an overlapping filled circle. The rectangle stays a native object. The eraser draws against the transparent bitmap of the next raster run and leaves the rectangle intact. Reporting a skip does not restore the cutout. The painted backdrop must share the raster run with the eraser for the cutout to appear.
- evidence: read
- severity: medium
- size: design
- cause: raster runs split at the backdrop dependency
- confidence: sure

## Rounded raster dimensions can extend an auto-length label past its requested length
- where: packages/p-touch/src/lbx/writeLbx.ts:226 (rasterObject)
- scenario: Export an auto-length 10.3pt label at the default 180dpi with a gradient reaching the right edge. The core rasterizer rounds 25.75 dots to 26. If the last column has ink, the image ends at 10.4pt. Native objects are tested against the requested 10.3pt ending, while the raster image is appended with no equivalent bound and can drive P-touch's fit beyond that ending.
- evidence: read
- severity: low
- size: function
- cause: rounded pixel bounds converted back without the page bound
- confidence: likely

## A carried butt-capped line can disappear inside a rectangular clip
- where: packages/p-touch/src/lbx/shapes.ts:105 (inkBox)
- scenario: Carry a horizontal 2pt line with SQUARE ends (the writer's butt-cap mapping) starting at x=10 and ending at x=30, inside a rectangular clip from x=10 to x=40 with room above and below. The ink starts at x=10, but the bounds subtract half the pen width along x as if the pen projected past the endpoint. The clip check rejects the entire carried line. The same overestimate can force an ordinary butt-capped line starting at x=0 into raster fallback on an auto-length label.
- evidence: read
- severity: medium
- size: function
- cause: direction-independent endpoint expansion
- confidence: sure

## Fully hidden paint can be reported as omitted content
- where: packages/p-touch/src/lbx/writeLbx.ts:176 (collect)
- scenario: Call the documented no-rasterizer form of lbxConfig with an alpha-zero group containing a filled rectangle. The group passes zero down to the leaf, whose solid fill fails the opaque-color test. The rectangle is queued for rasterization and reported in skipped even though the label loses no paint. An equivalent hidden carrier already returns an empty object array without a skip.
- evidence: read
- severity: low
- size: line
- cause: ordinary paint has no zero-opacity early exit
- confidence: sure

## Text round-trip comparison discards the generated vertical alignment
- where: packages/p-touch/src/pbt.fixture.ts:114 (shape)
- scenario: The round-trip property in writeLbx.pbt.test.ts compares config.objects.map(shape) with the parsed objects. The fixture generates top-aligned text, but shape drops verticalAlignment, so parsing that text as bottom-aligned still passes the equality check even though the printed position changes.
- evidence: read
- severity: low
- size: line
- cause: round-trip projection omits a layout field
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
