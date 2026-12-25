## Descendant pseudo-element selectors are matched as host selectors
- where: apps/theme-editor/src/theme/inspect.ts:41 (pseudoSplit)
- scenario: A component styles `.card ::before { color: var(--wzl-fg) }`. Clicking a child with that pseudo-element misses fg because trimming the host turns the selector into `.card` instead of `.card *`. Clicking the card itself can report fg even though the selector only addresses descendants.
- evidence: read
- severity: medium
- size: line
- cause: descendant combinator trimmed before testing it
- confidence: sure

## Rules from disabled or nonmatching stylesheets can win inspection
- where: apps/theme-editor/src/theme/inspect.ts:199 (tokensReadAt)
- scenario: A base sheet gives a button `color: var(--wzl-fg)` and a later print-only style element gives it `color: var(--wzl-accent)`. On screen the inspector lists accent because the top-level sheet is traversed without checking its media. A disabled sheet can similarly displace fg.
- evidence: read
- severity: medium
- size: function
- cause: sheet applicability checked only for imports
- confidence: sure

## Token inspection ranks declarations without cascade layers
- where: apps/theme-editor/src/theme/inspect.ts:74 (beats)
- scenario: A layered `.card .button` rule uses accent and an unlayered `.button` rule uses fg for the same property. The browser uses fg while the inspector reports accent because it ranks by specificity without accounting for the layer.
- evidence: read
- severity: medium
- size: design
- cause: winner rank has no cascade layer
- confidence: sure

## Inspector drops nested selectors that use the nesting selector
- where: apps/theme-editor/src/theme/inspect.ts:50 (specificityAt)
- scenario: A component stylesheet declares `.card { & .title { color: var(--wzl-fg) } }`. Clicking the title misses fg because traversal passes the nested selector directly to `Element.matches` without the enclosing rule's selector.
- evidence: read
- severity: medium
- size: design
- cause: rule traversal loses nesting context
- confidence: sure

## An invalid custom-property alias suppresses an active fallback
- where: apps/theme-editor/src/theme/inspect.ts:215 (tokensReadAt)
- scenario: A component declares `--local: var(--missing); color: var(--local, var(--wzl-fg))`. The browser uses fg because local fails substitution. Inspection sees that local has a declaration and skips fg.
- evidence: read
- severity: medium
- size: function
- cause: declaration presence stands in for a valid computed value
- confidence: sure

## DTCG downloads omit ramp order and tint lists
- where: apps/theme-editor/src/theme/model.ts:98 (runtimeTheme)
- scenario: Download the built-in weasel definition as DTCG. Baking supplies ramp metadata and the definition's tint list, but the adapter drops both before calling toDtcg. The resulting file cannot round-trip those extensions, including the declared order of the ramp's steps.
- evidence: read
- severity: medium
- size: line
- cause: baked ramp and tint metadata dropped during conversion
- confidence: sure

## Scale bars disappear when a step is pinned to a dimension alias
- where: apps/theme-editor/src/theme/scales.ts:29 (scaleTable)
- scenario: Pin a spacing step to another spacing token with a typed reference such as `{space-md}`. The scale table returns the reference text even when the runtime resolves it to 8px. ScalesLayer's pixel parser rejects the braces, so the step loses its measurement bar.
- evidence: read
- severity: medium
- size: function
- cause: chart input uses an unresolved token value
- confidence: sure

## Semantic checks show valid short hex colors as unmeasured
- where: apps/theme-editor/src/theme/semantics.ts:142 (semanticRows)
- scenario: Pin a checked text token to opaque `#fff` over an opaque black surface. The engine accepts the short hex, normalizes it and measures 21:1. The semantic row's six-digit-only check marks the ratio unmeasured and fails the aggregate.
- evidence: read
- severity: medium
- size: function
- cause: editor and engine accept different opaque hex forms
- confidence: sure

## Ramp lightness disappears for opaque short hex pins
- where: apps/theme-editor/src/theme/ramps.ts:31 (lightnessOf)
- scenario: Pin a ramp step to `#fff` in a definition. The swatch draws white and the theme engine can measure it, but the ramp view reports NaN and drops both adjacent deltas from its spread calculation.
- evidence: read
- severity: medium
- size: function
- cause: measurement accepts only six-digit hex
- confidence: sure

## Selecting Reference can immediately write a dangling reference
- where: apps/theme-editor/src/theme/semantics.ts:85 (defaultRule)
- scenario: Edit a literal in a root theme with no ramps, then select Reference in the rule picker. The option is enabled and writes a reference to `gray-`, which does not exist. The draft stops deriving even if another literal semantic exists that the default could reference.
- evidence: read
- severity: medium
- size: function
- cause: reference default assumes a ramp even when none is available
- confidence: sure

## Collapsed ramp intervals are excluded from the spread
- where: apps/theme-editor/src/theme/ramps.ts:34 (spreadOf)
- scenario: Pin a ramp step to its neighbor's exact color. With at least two other measurable gaps, the summary still gives a finite ratio of the largest gap to the smallest positive gap. The actual smallest gap is zero, so the summary conceals the collapsed interval.
- evidence: read
- severity: low
- size: function
- cause: zero treated as an unmeasurable gap
- confidence: sure

## Group-qualified references lose the semantic's ramp-step label
- where: apps/theme-editor/src/theme/model.ts:238 (stepOf)
- scenario: Enter `color.gray-100` as a semantic's reference. The runtime resolves the grouped reference to gray-100, but the semantic row loses the step label because the editor's alias parser excludes dots. The equivalent bare reference retains the label.
- evidence: read
- severity: low
- size: line
- cause: local alias grammar is narrower than the theme resolver's
- confidence: sure

## Shorthand declarations can leave overridden tokens in inspection
- where: apps/theme-editor/src/theme/inspect.ts:140 (tokensReadAt)
- scenario: A component rule sets `border-color: var(--wzl-border)` and a later matching rule sets `border: 1px solid var(--wzl-accent)`. The browser gives every border color to accent, while inspection reports both tokens because it gives border-color and border separate winner slots.
- evidence: read
- severity: medium
- size: design
- cause: cascade keyed by declaration spelling instead of affected longhands
- confidence: sure

## Files read

apps/theme-editor/src/theme/exportFiles.ts
apps/theme-editor/src/theme/fixtures.ts
apps/theme-editor/src/theme/inspect.ts
apps/theme-editor/src/theme/issues.ts
apps/theme-editor/src/theme/model.ts
apps/theme-editor/src/theme/ramps.ts
apps/theme-editor/src/theme/scales.ts
apps/theme-editor/src/theme/semantics.ts
apps/theme-editor/src/theme/starter.ts
apps/theme-editor/src/useFlash.ts
apps/theme-editor/src/useLabHistory.ts
apps/theme-editor/src/usePrefsHistory.ts

<!-- done: 13 findings, files read: 12 -->
