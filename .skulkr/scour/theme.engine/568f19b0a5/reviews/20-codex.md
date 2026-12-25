## Descendant elements cannot select axis values introduced by a child theme
- where: packages/theme/src/engine/emit/css.ts:320 (emitCss)
- scenario: The root defines gap as 8px. A child introduces density with roomy at 8px and compact at 4px. Inside an element stamped with the child's theme, a descendant stamped only with compact inherits 8px. The toggle is emitted, but the child's 4px declaration requires both attributes on the same element and the unscoped blocks enumerate only the root's axes.
- evidence: read
- severity: medium
- size: design
- cause: unscoped blocks omit child-only axis values
- confidence: sure

## Axis dependency analysis loses the target of a seed-supplied alias
- where: packages/theme/src/engine/deps.ts:242 (axisDependencies)
- scenario: A constant seed contains "{gap}", gap varies by density, and a dimension component takes "{seeds.spacing}". Derive resolves the component to "{gap}". Dependency analysis scans the seed but keeps only its axes, so the component has no density dependency. On a nested compact stamp the CSS custom property retains its ancestor's already-substituted gap.
- evidence: read
- severity: medium
- size: function
- cause: seed expansion discards reference edges
- confidence: sure

## A ramp anchor step named description can hide an axis dependency
- where: packages/theme/src/engine/deps.ts:53 (scan)
- scenario: A lightness ramp has a step named description, and its anchor for that step varies by mode. Derive settles the anchor normally. The dependency scan skips the entire description key even in an anchor map, so CSS omits mode overrides for the ramp.
- evidence: read
- severity: medium
- size: function
- cause: text-field exclusions apply to arbitrary map keys
- confidence: sure

## A partial child semantic suppresses the parent pin where the semantic is absent
- where: packages/theme/src/engine/merge.ts:27 (ownTokens)
- scenario: A parent pins badge to a typed color. A child declares a badge semantic for light mode only. In dark mode foldChain removes the parent pin even though the semantic has no branch. Derive loses badge and can throw if a surviving reference needs it, while baked lookup falls through to the parent.
- evidence: read
- severity: medium
- size: function
- cause: semantic and component names are treated as unconditional producers
- confidence: sure

## DTCG aliases retain the default type path when a target changes type on a non-mode axis
- where: packages/theme/src/engine/emit/dtcg.ts:115 (toDtcg)
- scenario: A theme token size has type dimension at compact density and number at roomy density. A fixed alias to size exports as "{dimension.size}" at compact and gets no roomy alias override, even though the roomy target is exported under number. A DTCG consumer needs "{number.size}" for that selection.
- evidence: read
- severity: medium
- size: function
- cause: only the alias's own non-mode branches contribute override axes
- confidence: sure

## An opaque alpha override is rejected as a contrast surface
- where: packages/theme/src/engine/semantics.ts:84 (deriveSemantics)
- scenario: A surface pin is a solid white hex or a reference to one and explicitly sets alpha to 1. A contrast chooser using it reports that both sides must be solid. The post-derive audit makes the same mistake at line 250, although an alpha of 1 is fully opaque.
- evidence: read
- severity: medium
- size: function
- cause: color readers reject any explicit alpha
- confidence: sure

## Contrast selection rejects a valid ramp whose two endpoints have the same lightness
- where: packages/theme/src/engine/semantics.ts:187 (deriveOne)
- scenario: A lightness ramp runs from white to white and anchors its middle step to black. A semantic asks for 4.5:1 against white. The black step passes at 21:1, but the chooser returns no token before comparing ratios because the two endpoint lightnesses match.
- evidence: read
- severity: low
- size: line
- cause: direction is mandatory before the direction-independent contrast fallback
- confidence: sure

## A root theme with a case-conflicting sibling axis throws after validation
- where: packages/theme/src/engine/emit/tokens.ts:55 (generateTokens)
- scenario: Two children of one root introduce independent axes named density and Density respectively. Each chain passes derive checks, but their CSS attributes collide. emitCss detects the combined conflict and throws out of generateTokens instead of returning its problems result.
- evidence: read
- severity: medium
- size: function
- cause: cross-theme axis validation runs only inside the emitter
- confidence: sure

## Literal semantic aliases lose their ramp position
- where: packages/theme/src/engine/semantics.ts:130 (deriveOne)
- scenario: Define accent as a literal semantic with value "{blue-500}", then derive hover with an offset from accent. The alias resolves to the ramp step, but the offset reports that accent does not end on a ramp step. The equivalent ref rule supplies a position.
- evidence: read
- severity: medium
- size: function
- cause: literal aliases participate in value resolution only
- confidence: sure

## Contrast selection can choose the farther of two passing steps
- where: packages/theme/src/engine/semantics.ts:214 (deriveOne)
- scenario: A two-step black-to-white ramp is used against "#757575" with a 4.5 minimum. Both endpoints pass and white is closer in OKLCH lightness. The chooser walks toward black first and returns it, despite the ContrastRule contract specifying the nearest passing step.
- evidence: read
- severity: medium
- size: function
- cause: farther endpoint determines which side is searched first
- confidence: sure

## Color-producing semantic rules accept a type override that they discard
- where: packages/theme/src/engine/semantics.ts:305 (atStep)
- scenario: A typed caller sets type on a step, offset, or contrast semantic through SemanticCommon. Derive accepts the string without an issue and always writes color, so that field has no effect on these variants.
- evidence: read
- severity: low
- fix: packages/theme/src/definition.ts, packages/theme/src/engine/ruleShape.ts
- size: design
- cause: shared type override is exposed on fixed-type rule variants
- confidence: sure

## Files read

packages/theme/src/engine/axisIssues.ts
packages/theme/src/engine/bake.ts
packages/theme/src/engine/color/generate.ts
packages/theme/src/engine/color/hueNames.ts
packages/theme/src/engine/color/hueSearch.ts
packages/theme/src/engine/color/oklch.ts
packages/theme/src/engine/color/paletteStats.ts
packages/theme/src/engine/color/placement.ts
packages/theme/src/engine/definition.fixture.ts
packages/theme/src/engine/deps.ts
packages/theme/src/engine/derive.ts
packages/theme/src/engine/emit/cascade.fixture.ts
packages/theme/src/engine/emit/contexts.ts
packages/theme/src/engine/emit/css.ts
packages/theme/src/engine/emit/dtcg.ts
packages/theme/src/engine/emit/e.tokens.css
packages/theme/src/engine/emit/manifest.ts
packages/theme/src/engine/emit/themes.ts
packages/theme/src/engine/emit/tokens.ts
packages/theme/src/engine/entries.ts
packages/theme/src/engine/merge.ts
packages/theme/src/engine/pinValues.ts
packages/theme/src/engine/ramps.ts
packages/theme/src/engine/references.ts
packages/theme/src/engine/ruleShape.ts
packages/theme/src/engine/safeNames.ts
packages/theme/src/engine/scales.ts
packages/theme/src/engine/semantics.ts
packages/theme/src/engine/steps.ts
packages/theme/src/engine/tokenSink.ts
packages/theme/src/engine/types.ts

<!-- done: 11 findings, files read: 31 -->
