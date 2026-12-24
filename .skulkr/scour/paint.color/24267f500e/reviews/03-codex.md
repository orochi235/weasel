## Legacy RGB accepts channel combinations that CSS rejects
- where: packages/paint/src/color.ts:222 (parseRgbFunction)
- scenario: An editor validates `rgb(255, 0%, 0)` without a browser. The parser accepts independently scaled channels and the fallback validator says it is red. Legacy comma syntax requires all three channels to use the same number or percentage form, so the browser rejects the same entry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: no legacy RGB unit consistency check
- confidence: sure

## Color validation treats uppercase unresolved variables differently from lowercase ones
- where: packages/paint/src/cssColor.ts:17 (parsesAsColor)
- scenario: In a browser that supports custom properties, `VAR(--accent)` reaches CSS.supports and passes, while `var(--accent)` is deliberately rejected. CSS function names are case insensitive, so both should receive the same rejection.
- evidence: read
- severity: low
- fix:
- size: line
- cause: case-sensitive variable exclusion
- confidence: sure

## Headless color validation accepts malformed HWB channel lists
- where: packages/paint/src/cssColor.ts:47 (isColorFunction)
- scenario: `parsesAsColor('hwb(120 30%)', null)` returns true because its closing parenthesis is in the expected position. The missing blackness channel makes this invalid and a browser rejects it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: balanced parentheses substitute for channel validation
- confidence: sure

## An OKLCh gradient alpha-weights hue despite promising CSS interpolation
- where: packages/paint/src/gradient.ts:75 (lerpPremultiplied)
- scenario: Halfway from opaque red to blue with alpha 0.5 in an OKLCh gradient, hue advances one third of the arc along with lightness and chroma. CSS advances hue half the arc and applies the alpha weighting only to lightness and chroma. The package's color-mix path already uses separate interpolation parameters for this case.
- evidence: read
- severity: medium
- fix: packages/paint/src/colorSpaces.ts
- size: function
- cause: shared interpolation parameter for hue and premultiplied components
- confidence: sure

## Bounds-mode gradient construction returns unnormalized geometry
- where: packages/paint/src/gradient.ts:176 (gradientForBounds)
- scenario: Construct a linear gradient over `{x: 40, y: 20, width: 100, height: 50}` with `units: 'bounds'`. The helper emits endpoints `(40,45)` and `(140,45)`; the renderer reads these as fractions of the node's box, placing the entire ramp past the right edge. The corresponding fractional endpoints are `(0,0.5)` and `(1,0.5)`. The built-in seeds avoid the issue by passing a unit box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unit flag changes without changing geometry coordinates
- confidence: sure

## Paint validation admits a texture with no handle
- where: packages/paint/src/isPaint.ts:13 (BUILTIN_SHAPES)
- scenario: A stored paint of `{kind: 'texture'}` passes the preferences repair guard, which keeps it instead of using the default. The renderer's pattern batch reads `fill.texture.id` and throws. Texture is a built-in kind with a required handle.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing built-in texture shape
- confidence: sure

## The paint guard asserts that an unchecked custom color is a string
- where: packages/paint/src/isPaint.ts:29 (isPaint)
- scenario: A registered paint uses `{kind: 'thermal', color: [1, 0, 0]}` as its own schema. After `isPaint(value)`, `value.color?.toUpperCase()` typechecks and throws. The guard accepts arbitrary schemas for registered kinds, so its result type must preserve the uncertainty of their color field.
- evidence: read
- severity: low
- fix:
- size: design
- cause: custom-kind acceptance exceeds the predicate type
- confidence: sure

## Gradient fills pop in halfway through an animation from no fill
- where: packages/paint/src/lerpPaint.ts:133 (lerpFill)
- scenario: Interpolating from null to a linear-gradient fill gives an empty fill at 0.49 and the fully opaque gradient at 0.5. The fill API promises a transparent copy of the incoming paint on the missing side. Only parseable solids get such a copy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing-side fade is implemented only for solids
- confidence: sure

## A tapered stroke keeps its explicit anchor widths while appearing from nothing
- where: packages/paint/src/lerpPaint.ts:177 (lerpStroke)
- scenario: Animate null to a solid stroke with width 8 and `vertexWidths: [4, 8]`. At one quarter the nominal width is 2, but the path still uses widths 4 and 8 at the anchors because the array is copied wholesale. The visible stroke fades in at full anchor thickness instead of also thinning from zero as documented.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing-side zero width does not reach anchor widths
- confidence: sure

## A command stroke can carry unresolved paint inside its marker drawing
- where: packages/paint/src/commandPaint.ts:44 (CommandStroke)
- scenario: A caller can put an image paint with a source URL in `markerEnd.drawing.fill` on a direct draw command. The command type narrows the line paint but leaves the marker's fill and outline typed as full node paints, despite draw commands having no decoder or node bounds to resolve those paints. The command type should require resolved marker paints as well.
- evidence: read
- severity: medium
- fix: packages/paint/src/markerRef.ts
- size: design
- cause: command paint narrowing stops at the outer stroke
- confidence: likely

## Files read

packages/paint/src/alignedStrokeRect.ts
packages/paint/src/chromaCurve.ts
packages/paint/src/color.ts
packages/paint/src/colorSpaces.ts
packages/paint/src/commandPaint.ts
packages/paint/src/contrast.ts
packages/paint/src/cssColor.ts
packages/paint/src/gradient.ts
packages/paint/src/hex.ts
packages/paint/src/hexAlpha.ts
packages/paint/src/hsl.ts
packages/paint/src/hue.ts
packages/paint/src/index.ts
packages/paint/src/isPaint.ts
packages/paint/src/lerpPaint.ts
packages/paint/src/markerRef.ts

<!-- done: 10 findings, files read: 16 -->
