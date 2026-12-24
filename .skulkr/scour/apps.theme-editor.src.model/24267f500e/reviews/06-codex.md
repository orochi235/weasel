## Descendant pseudo-element selectors are matched against the ancestor itself
- where: apps/theme-editor/src/theme/inspect.ts:41 (pseudoSplit)
- scenario: Inspect a span inside a button styled with `.button ::before { color: var(--wzl-fg); }`. The host becomes `.button` after trimming, so the span's pseudo-element is missed. The selector should match the descendant host via `.button *`.
- evidence: read
- severity: medium
- size: line
- cause: trailing descendant combinator trimmed before detection
- confidence: sure

## Disabled or media-inactive sheets can supply inspector winners
- where: apps/theme-editor/src/theme/inspect.ts:189 (visitSheet)
- scenario: A document has an ordinary sheet setting a button color to `var(--wzl-fg)` and a later print-only style sheet setting it to `var(--wzl-accent)`. On screen the inspector reports accent because it visits that sheet unconditionally. A disabled sheet is also visited.
- evidence: read
- severity: medium
- size: line
- cause: sheet applicability only checked on import rules
- confidence: sure

## Custom properties inherited from the preview root disappear from the inspector
- where: apps/theme-editor/src/theme/inspect.ts:133 (tokensReadAt)
- scenario: Give the preview pane `--local-fg: var(--wzl-fg)` and a child `color: var(--local-fg, var(--wzl-accent))`. The browser inherits the pane's custom property and uses fg. The inspector omits the pane from lookup and reports accent.
- evidence: read
- severity: medium
- size: function
- cause: declaration reporting boundary also truncates variable inheritance
- confidence: sure

## DTCG export drops authored ramp and tint metadata
- where: apps/theme-editor/src/theme/model.ts:99 (runtimeTheme)
- scenario: Export DTCG from the starter theme with its gray and accent ramps, or from a definition with tints. Baking supplies ramps and tints, and `toDtcg` writes both as extensions when present. The intermediate Theme drops them, so the exported document loses the editor's ramp step ordering and tint data.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/model.ts, apps/theme-editor/src/theme/exportFiles.ts
- size: line
- cause: incomplete projection of baked themes
- confidence: sure

## The reference picker can create a dangling reference without user input
- where: apps/theme-editor/src/theme/semantics.ts:85 (defaultRule)
- scenario: Open a root theme with a literal semantic and no ramps and change its kind to Reference. The picker enables the choice and writes `gray-`, which names no token. Deriving the draft throws on the dangling reference. The editor should seed a usable target when available or wait for one before writing.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/semantics.ts, apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: function
- cause: fallback reference fabricated from a missing ramp
- confidence: sure

## Short opaque hex colors are reported as unmeasured contrast
- where: apps/theme-editor/src/theme/semantics.ts:142 (semanticRows)
- scenario: Enter an opaque literal foreground `#fff` with a contrast check against a black surface. The engine's check accepts short hex and measures the contrast, while the semantic row rejects the short spelling and shows an unmeasured check.
- evidence: read
- severity: medium
- size: function
- cause: stricter color parser in the editor projection
- confidence: sure

## Identical neighboring ramp swatches are omitted from the spread statistic
- where: apps/theme-editor/src/theme/ramps.ts:35 (spreadOf)
- scenario: Pin one step of a long ramp to the exact color of its neighbor. The adjacent difference becomes zero, but the spread still shows the finite largest-to-smallest positive difference ratio. A zero minimum should register as a collapsed interval in the statistic.
- evidence: read
- severity: medium
- size: function
- cause: zero treated as unmeasurable
- confidence: sure

## Scale tables show alias syntax instead of the effective dimension
- where: apps/theme-editor/src/theme/scales.ts:30 (scaleTable)
- scenario: Pin a spacing step to another spacing token using a reference such as `{space-md}`. Derive retains the alias for runtime resolution. The scale table displays the raw alias where its value column is meant to show the resulting dimension, such as `12px`.
- evidence: read
- severity: low
- size: function
- cause: table uses derived token syntax before reference resolution
- confidence: sure

## Ramp previews use another selection's step order
- where: apps/theme-editor/src/theme/ramps.ts:41 (rampView)
- scenario: Import a ramp with steps `[a,b,c]` in one mode and `[a,c,b]` in another and preview the latter mode. The union records first-seen order, so the row and neighboring lightness deltas follow the former mode instead of the active one.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/ramps.ts, apps/theme-editor/src/layers/RampsLayer.tsx
- size: function
- cause: union of steps used for a single-selection preview
- confidence: sure

## Semantic ramp-step tracing stops at a supported grouped alias
- where: apps/theme-editor/src/theme/model.ts:243 (stepOf)
- scenario: Enter `{color.gray-50}` as a literal semantic value. The theme resolver follows this grouped DTCG alias to gray-50 and displays the color, but the semantic row omits its ramp step because the local reference pattern excludes dots.
- evidence: read
- severity: low
- size: line
- cause: duplicate alias parser accepts fewer forms
- confidence: sure

## Switching to Offset can choose a literal over a usable ramp-backed source
- where: apps/theme-editor/src/theme/semantics.ts:77 (defaultRule)
- scenario: In a theme with a literal semantic first and a ramp-backed surface semantic second, switch a third semantic to Offset. The drawer passes the other names in order and the default uses the literal. The engine rejects that source because it ends on no ramp step, even though a usable source is available.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/semantics.ts, apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: design
- cause: candidate names lack source eligibility
- confidence: sure

## Inspector misses fallbacks when a custom property computes to an invalid value
- where: apps/theme-editor/src/theme/inspect.ts:213 (tokensReadAt)
- scenario: Style a button with `--local: var(--missing); color: var(--local, var(--wzl-fg))`, with no definition of `--missing`. The browser uses fg. The inspector treats the declaration of local as sufficient to suppress the fallback and omits fg.
- evidence: read
- severity: medium
- size: function
- cause: checks declaration presence instead of computed validity
- confidence: sure

## Native nested selectors lose the declarations that use theme tokens
- where: apps/theme-editor/src/theme/inspect.ts:180 (tokensReadAt)
- scenario: Inspect a hovered button styled with `.button { &:hover { color: var(--wzl-accent); } }`. The browser applies accent. The inspector visits the nested selector without the enclosing selector and cannot match it in the parent's context.
- evidence: read
- severity: low
- size: function
- cause: CSS nesting context discarded during descent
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
