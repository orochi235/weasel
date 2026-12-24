## Rolling back one command can abort export after many valid streams
- where: packages/pdf/src/objects.ts:130 (PdfObjects.rollback)
- scenario: Export a large multipage document with roughly 150,000 distinct embedded images or other deferred streams followed by a command with a non-finite path coordinate. writeOne calls rollback, which spreads every retained stream into one splice call and exceeds the JavaScript engine's argument limit. The export throws instead of returning the valid pages and reporting the skipped command.
- evidence: read
- severity: low
- fix: packages/pdf/src/objects.ts
- size: function
- cause: unbounded spread into splice
- confidence: sure

## Isolated groups apply color matrices before their children are composited
- where: packages/pdf/src/groupOps.ts:149 (isolatedGroup)
- scenario: Export an isolated group with two overlapping opaque rectangles and a matrix that halves alpha. The renderer merges the rectangles into an opaque surface and then halves its alpha. The PDF halves each rectangle's alpha inside the form, making their overlap 75% opaque and letting the lower rectangle show through the upper one.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts, packages/pdf/README.md
- size: design
- cause: surface color matrix passed to the children's draw state
- confidence: sure

## Custom vertex shaders are cropped to a rectangle they can draw outside
- where: packages/pdf/src/groupOps.ts:75 (writeShader)
- scenario: Register a program with its own vertex shader that expands the quad 10 points past the supplied bounds, then export it with a raster hook. The hook is asked to draw only the declared bounds, so the expansion is lost. The renderer's DrawCommand contract explicitly lets a custom vertex shader control its coverage, and its bounds code treats such a shader as unbounded.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: function
- cause: unconditional use of built-in vertex bounds
- confidence: sure

## Shader rasters lose the enclosing coordinate frame
- where: packages/pdf/src/groupOps.ts:81 (writeShader)
- scenario: Put a shader that uses u_view or u_worldOrigin to anchor a procedural grid inside a group translated by 15 points. Rendering the scene shifts the grid phase. The PDF hook receives the bare shader command, so it calculates the uniforms with the initial frame. The inverse matrix used during PDF placement only restores the raster's page position and cannot recover the grid phase.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: function
- cause: raster input omits enclosing transform
- confidence: sure

## PDF fades custom shader output even when the program does not honor group alpha
- where: packages/pdf/src/groupOps.ts:81 (writeShader)
- scenario: Render a full custom GLSL program that outputs opaque red and never reads the optional group alpha uniform, inside a non-isolated group at alpha 0.5. The renderer leaves the red opaque because the program is responsible for reading that uniform. PDF applies alpha 0.5 to the returned raster regardless, so the result is translucent.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: function
- cause: group mapping applied after the shader instead of supplied to it
- confidence: sure

## A singular enclosing transform silently drops screen-space shaders
- where: packages/pdf/src/groupOps.ts:60 (drawRaster)
- scenario: Export a frame where an animated parent reaches scale zero while a descendant shader uses the built-in screen-space quad and a solid fragment color. The renderer draws the quad because its geometry does not depend on that scale. PDF calls the raster hook, then discards even a valid returned bitmap because the current transform cannot be inverted.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts, packages/pdf/src/drawCommands.ts
- size: design
- cause: page-space image placement requires an inverse of the current transform
- confidence: sure

## The wild-coordinate generator discards non-finite gradient geometry
- where: packages/pdf/src/pbt.fixture.ts:112 (paint)
- scenario: The invalid-coordinate property calls commands with wildCoord and generates a linear gradient with Infinity in from.x. The JSON round trip converts Infinity to null although the result is cast to CommandPaint. The property exercises a null coordinate that can coerce to zero instead of testing how the writer handles the non-finite gradient it generated.
- evidence: read
- severity: low
- fix: packages/pdf/src/pbt.fixture.ts
- size: line
- cause: JSON cloning changes non-finite numbers
- confidence: sure

## Files read
packages/pdf/src/groupOps.ts
packages/pdf/src/images.ts
packages/pdf/src/index.ts
packages/pdf/src/latin1.ts
packages/pdf/src/num.ts
packages/pdf/src/objects.ts
packages/pdf/src/pathOps.ts
packages/pdf/src/pbt.fixture.ts

<!-- done: 7 findings, files read: 8 -->
