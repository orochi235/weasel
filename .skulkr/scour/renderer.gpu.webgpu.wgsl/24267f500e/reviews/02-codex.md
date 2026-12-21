## Non-batched patterns enlarge explicitly small tiles
- where: packages/renderer/src/gpu/webgpu/wgsl/patternFill.ts:10 (shadePaint)
- scenario: A TexturePaint in object-bounding-box units specifies a width of 0.00005, which tileExtent preserves and patternBatchPaint uses as-is. On a large zoomed shape, switching from the batched fill to the standalone path or glyph paint doubles the tile width to 0.0001. The same paint should repeat at its specified interval on both paths.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/patternFill.ts
- size: line
- cause: shader minimum applied after tile extent validation
- confidence: sure

## A partial destination-out can leave a pick ID on a pixel below minAlpha
- where: packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:32 (fs)
- scenario: Render an identified 60%-opaque shape with minAlpha 0.5, then cover it with a 50%-opaque destination-out group. The color blend reduces the shape to alpha 0.3, but the ID shader compares the remaining fraction 0.5 to the threshold and keeps the ID. The erase decision needs the parent's actual remaining alpha.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts
- size: design
- cause: destination coverage treated as fully opaque
- confidence: sure

## Source-in group picking can claim pixels the group never paints
- where: packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:35 (fs)
- scenario: Place a source-in group with a picked opaque child partly over a transparent parent. The color blend multiplies the source by the destination alpha and paints nothing in the transparent part. The ID composite sees the opaque child in scratch and installs its ID across the transparent part too, because only zero-source blend modes take a special path.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts
- size: design
- cause: claim uses source alpha before destination-dependent blend
- confidence: sure

## A semicolon in a directive comment breaks paint and custom shader assembly
- where: packages/renderer/src/gpu/webgpu/wgslLexical.ts:112 (liftDirectives)
- scenario: Start a registered shader or paint body with `diagnostic(off, derivative_uniformity /* tuning; revisit */);`. The directive matcher stops at the semicolon in the comment and inserts the kit prelude inside the comment, breaking compilation of an otherwise valid body. The directive should move intact.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslLexical.ts
- size: function
- cause: directive terminator search ignores comment boundaries
- confidence: sure

## Whitespace after var hides a uniform binding from reflection
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: In the renderer README's registered tint shader, write the same declaration with `var <uniform> params: Params;`. WGSL accepts the whitespace, but reflection skips the binding and builds a pipeline layout without the uniform that the fragment reads. The shader should bind the same tint with either formatting.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: line
- cause: address-space template required to touch var
- confidence: sure

## A type alias makes a registered shader's uniform block unbindable
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:119 (parseType)
- scenario: Give the README's tint vector a semantic name with `alias Tint = vec4f;` and declare `struct Params { u_tint: Tint }`. The same registered program and uniform value now fail on reflection with unsupported type Tint, although the WGSL type and buffer layout are identical.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgslReflect.ts
- size: design
- cause: type lookup never resolves aliases
- confidence: sure

## A vertex input struct alias hides its attribute locations
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:56 (inputsOf)
- scenario: Register a full WGSL module with `alias VertexInput = Vertex;`, where Vertex has the position and UV locations, and use VertexInput in the vertex entry signature. Reflection looks for a struct named VertexInput and reports no inputs. The pipeline cannot provide the locations the shader actually reads.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslLexical.ts
- size: function
- cause: entry reflection resolves literal struct names only
- confidence: sure

## A fragment output struct alias hides its attachment locations
- where: packages/renderer/src/gpu/webgpu/wgslEntries.ts:80 (reflectEntries)
- scenario: A full registered WGSL module returns `ColorOutput`, an alias for the struct that writes color at location 0. Reflection reports an empty output set instead of location 0, so pipeline setup treats the fragment as having no color output.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslLexical.ts
- size: function
- cause: result reflection resolves literal struct names only
- confidence: sure

## A copy group leaves stale IDs where it clears the parent
- where: packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:35 (fs)
- scenario: Draw an identified opaque backdrop and then a copy group containing a smaller opaque rectangle. The color composite replaces the backdrop even outside the group's rectangle with transparent pixels. There the ID shader emits transparent zero under source-over blending, leaving the backdrop's ID in the cleared area. It should erase the ID where copy removed the backdrop.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idComposite.ts
- size: function
- cause: erase branch requires a zero source factor
- confidence: sure

## Named arithmetic array lengths fail uniform reflection
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:119 (parseType)
- scenario: A registered shader stores two vec4f entries per item in a parameter block and sizes it with `const COUNT = 8 * 2;` and `array<vec4f, COUNT>`. The array has a valid 16-byte stride and the same layout as `array<vec4f, 16>`, but reflection throws unknown array size COUNT because moduleConsts only collects literal initializers.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslLexical.ts
- size: design
- cause: constant table omits evaluated integer declarations
- confidence: sure

## Unicode texture names silently drop the binding from the pipeline layout
- where: packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)
- scenario: In a registered WGSL shader, name the texture `色` and its sampler `色_sampler`, following the documented sampler naming rule, and give it a texture value under the key 色. WGSL allows those identifiers, but the reflection regex skips both declarations, so the pipeline lacks the bindings its fragment samples.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgslLexical.ts, packages/renderer/src/gpu/webgpu/wgslEntries.ts
- size: function
- cause: ASCII-only identifier matching
- confidence: sure

## Files read

packages/renderer/src/gpu/webgpu/wgsl/glyphLayer.ts
packages/renderer/src/gpu/webgpu/wgsl/glyphPaint.ts
packages/renderer/src/gpu/webgpu/wgsl/gradFill.ts
packages/renderer/src/gpu/webgpu/wgsl/hullCoverage.ts
packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
packages/renderer/src/gpu/webgpu/wgsl/idOut.ts
packages/renderer/src/gpu/webgpu/wgsl/kitPrograms.ts
packages/renderer/src/gpu/webgpu/wgsl/meshPaint.ts
packages/renderer/src/gpu/webgpu/wgsl/ownDrawPaint.ts
packages/renderer/src/gpu/webgpu/wgsl/paintPrelude.ts
packages/renderer/src/gpu/webgpu/wgsl/paintVertex.ts
packages/renderer/src/gpu/webgpu/wgsl/pathFill.ts
packages/renderer/src/gpu/webgpu/wgsl/patternFill.ts
packages/renderer/src/gpu/webgpu/wgsl/testNdc.ts
packages/renderer/src/gpu/webgpu/wgsl/trimmedRibbon.ts
packages/renderer/src/gpu/webgpu/wgslEntries.ts
packages/renderer/src/gpu/webgpu/wgslLexical.ts
packages/renderer/src/gpu/webgpu/wgslReflect.ts
packages/renderer/src/gpu/webgpu/wgslUniforms.ts

<!-- done: 11 findings, files read: 19 -->
