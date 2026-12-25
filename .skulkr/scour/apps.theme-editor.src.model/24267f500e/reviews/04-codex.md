## Descendant pseudo-element selectors are matched against the ancestor selector
- where: apps/theme-editor/src/theme/inspect.ts:41 (pseudoSplit)
- scenario: Inspect a span under an element with class card and a rule `.card ::before { color: var(--wzl-accent) }`. The browser matches the span's pseudo-element, but the inspector trims the descendant combinator and tests the span against `.card`, omitting accent.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/inspect.ts
- size: line
- cause: whitespace trimmed before detecting the combinator
- confidence: sure

## Inactive stylesheets can supply the inspector's winning declaration
- where: apps/theme-editor/src/theme/inspect.ts:189 (visitSheet)
- scenario: A later stylesheet with media="print" overrides a preview button's color using a different token. On screen the browser uses the first sheet's token, but the inspector walks the print sheet and reports its token. Disabling the later sheet produces the same mismatch.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/inspect.ts
- size: line
- cause: sheet-level applicability ignored
- confidence: sure

## Nested CSS rules lose their parent selector scope
- where: apps/theme-editor/src/theme/inspect.ts:184 (visit)
- scenario: A stylesheet contains `.card { .label { color: var(--wzl-accent) } }`. Inspect a label outside a card. The nested rule is visited with unchanged reach, and its selector can match that label even though the browser only applies the declaration within a card.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/inspect.ts
- size: function
- cause: style-rule nesting context discarded
- confidence: sure

## Cascade layers do not participate in ranking declarations
- where: apps/theme-editor/src/theme/inspect.ts:71 (beats)
- scenario: An unlayered button color uses one token and a later layered rule of identical specificity uses another. The browser gives unlayered normal declarations priority, while the inspector reports the layered token by source order.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/inspect.ts
- size: design
- cause: cascade layer rank missing
- confidence: sure

## Custom-property aliases on the preview root are ignored
- where: apps/theme-editor/src/theme/inspect.ts:133 (tokensReadAt)
- scenario: The preview root declares `--panel-fg: var(--wzl-fg)` and a button inside uses `color: var(--panel-fg)`. The button inherits the alias and renders using fg, but the inspector cannot find the alias because it collects no custom properties on the root or its ancestors. Excluding their ordinary declarations from the reported reads can still allow resolving inherited aliases there.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/inspect.ts
- size: function
- cause: inspection boundary also used as inheritance boundary
- confidence: sure

## DTCG export drops ramp and tint metadata
- where: apps/theme-editor/src/theme/model.ts:99 (runtimeTheme)
- scenario: Export a draft with a named ramp and a tint palette as DTCG. Baking retains the ordered ramp steps and tint list, but runtimeTheme drops both fields before exportFile calls toDtcg, so the resulting file has neither metadata extension and cannot round-trip them.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/model.ts
- size: line
- cause: partial baked theme projection
- confidence: sure

## A repeated ramp color is omitted from the spread measurement
- where: apps/theme-editor/src/theme/ramps.ts:35 (spreadOf)
- scenario: Pin one ramp step to its neighbor's color, leaving at least two other nonzero lightness gaps. The spread badge displays a finite ratio from the nonzero gaps alone even though the smallest actual gap is zero and the documented largest-over-smallest ratio is no longer finite.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/ramps.ts
- size: line
- cause: zero gaps removed before finding the minimum
- confidence: sure

## Scale cells display raw aliases in place of resolved values
- where: apps/theme-editor/src/theme/scales.ts:30 (scaleTable)
- scenario: Pin a spacing step to a dimension alias such as `{space-md}` in a definition. The column strings the derived token's raw reference and displays the alias text where the scale table promises the effective value, such as 8px.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/scales.ts
- size: function
- cause: derived token read without resolving references
- confidence: sure

## The Reference picker starts with a nonexistent token when no ramp step is available
- where: apps/theme-editor/src/theme/semantics.ts:85 (defaultRule)
- scenario: Open a semantic in a root theme with literal semantics and no ramps, or edit a flat rule where ramp steps vary with no common step. Reference remains enabled, and selecting it writes `gray-`, making the draft fail to derive even if another semantic is available as a target.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/semantics.ts
- size: function
- cause: unconditional default reference to a ramp step
- confidence: sure

## A contrast summary can pass while a mode has no token to measure
- where: apps/theme-editor/src/theme/semantics.ts:131 (semanticRows)
- scenario: Give a semantic a contrast check and make its dark rule pick a valid ramp step while the light rule names a step missing in light. If the dark check passes and the light rule produces no token, the row drops light before computing checks and shows a pass with zero unmeasured checks. The light check should be represented as unmeasured.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/semantics.ts
- size: function
- cause: missing-token modes filtered before check accounting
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

<!-- done: 10 findings, files read: 12 -->
