## Unsupported device features can activate container rules
- where: packages/svg/src/stylesheets/container.ts:95 (oneQueryHolds)
- scenario: With a root size container, `@container (dynamic-range: standard)` matches the default device environment. A size container cannot answer dynamic-range, so the rule should stay inactive.
- evidence: read
- severity: medium
- fix: packages/svg/src/stylesheets/media.ts
- size: design
- cause: device feature denylist used in place of size feature grammar
- confidence: sure

## A bare container name matches with no condition
- where: packages/svg/src/stylesheets/container.ts:90 (oneQueryHolds)
- scenario: If the root declares `container: card / size`, then malformed `@container card { rect { fill: red } }` applies the fill. Removing the name produces the empty string, which the media-list evaluator treats as a match.
- evidence: read
- severity: low
- size: line
- cause: empty media list semantics reused for a required container condition
- confidence: sure

## A container loses size-query support when it also declares scroll-state
- where: packages/svg/src/stylesheets/container.ts:62 (queryContainerOf)
- scenario: Replacing `container: card / inline-size` with the valid `container: card / inline-size scroll-state` makes `@container card (width > 100px)` stop matching the same 300px root. Adding scroll-state leaves the container eligible for inline-size queries.
- evidence: read
- severity: medium
- size: function
- cause: exact-type comparison discards combined container types
- confidence: sure

## Escaped container names fail to match their unescaped spelling
- where: packages/svg/src/stylesheets/container.ts:63 (queryContainerOf)
- scenario: A root with `container: c\61 rd / size` declares the name card and passes name validation. `@container card (width > 100px)` cannot find it because the root names are split on the escape terminator and compared as raw strings. An escaped spelling in the query also fails because its name is read with an identifier regex.
- evidence: read
- severity: low
- size: function
- cause: container names are not consumed and compared as decoded CSS identifiers
- confidence: sure

## A bad CSS string can swallow later valid rules
- where: packages/svg/src/stylesheets/cssTokens.ts:56 (stringToken)
- scenario: A stylesheet with `rect { fill: "oops` followed by a newline, `; } circle { fill: red; }` and then EOF loses the valid circle rule. The unescaped newline should end the bad string token so the stylesheet can recover at the closing brace.
- evidence: read
- severity: medium
- size: function
- cause: unescaped newlines are accepted inside strings
- confidence: sure

## Escaped important annotations lose declaration priority
- where: packages/svg/src/stylesheets/cssScan.ts:113 (parseDeclaration)
- scenario: With `rect { fill: red !\69 mportant; fill: blue }`, the first declaration ends in the identifier important and should win. The regex misses the escaped spelling and leaves the annotation in the fill value, so blue wins.
- evidence: read
- severity: low
- size: function
- cause: important annotation recognized by raw spelling instead of tokens
- confidence: sure

## Escaped media feature names are treated as unknown
- where: packages/svg/src/stylesheets/media.ts:107 (tokenize)
- scenario: On the default viewport, `@media (\77 idth > 200px)` should match the same way as `@media (width > 200px)`. The tokenizer rejects the backslash before it can resolve the feature name.
- evidence: read
- severity: low
- size: function
- cause: feature lexer bypasses CSS identifier decoding
- confidence: sure

## Calculated length thresholds never match media and container queries
- where: packages/svg/src/stylesheets/media.ts:181 (evaluateFeature)
- scenario: With a 900px-wide viewport, `@media (min-width: calc(48rem + 32px))` should match at the parser's default 16px media font size. The feature tokenizer rejects the function, so the condition evaluates to unknown even though each length unit works outside calc().
- evidence: read
- severity: medium
- size: design
- cause: range values only accept literal tokens
- confidence: sure

## Mixed-case media environment types fail case-insensitive matching
- where: packages/svg/src/stylesheets/media.ts:253 (evaluateQuery)
- scenario: `parseSvg(svg, { media: { type: 'PRINT' } })` skips an `@media print` rule even though media types are case-insensitive. The query is lowercased and the environment type is compared as supplied.
- evidence: read
- severity: low
- size: line
- cause: asymmetric media type normalization
- confidence: sure

## A malformed selector() list makes a supports condition true
- where: packages/svg/src/stylesheets/supports.ts:30 (evaluateSupports)
- scenario: `@supports selector(rect, circle)` applies its guarded rules because the default checker uses Element.matches(), which accepts selector lists. The selector() test takes one complex selector, so the comma-separated argument should fail. A comma inside a single selector such as `:is(rect, circle)` is valid.
- evidence: read
- severity: low
- size: line
- cause: selector-list validity reused for a single-selector grammar
- confidence: sure

## Comments inside selector support tests can make valid selectors fail
- where: packages/svg/src/stylesheets/supports.ts:28 (evaluateSupports)
- scenario: `@supports selector(./**/hot)` should ask whether the parser supports the class selector `.hot`. The condition is globally comment-stripped to `selector(. hot)`, which the selector checker rejects. Ordinary style rules use selectorText() to retain the original token adjacency.
- evidence: read
- severity: low
- fix: packages/svg/src/stylesheets/condition.ts, packages/svg/src/stylesheets/stylesheet.ts
- size: design
- cause: condition comment normalization applied to selector syntax
- confidence: sure

## Invalid unquoted keyframe names can shadow valid quoted names
- where: packages/svg/src/stylesheets/stylesheet.ts:188 (readBlock)
- scenario: A sheet defines `@keyframes "none" { to { opacity: 0 } }` and later `@keyframes none { to { opacity: 1 } }`. An element naming the animation with `animation-name: "none"` gets the later body even though none is reserved in the unquoted keyframe name grammar and that definition should be ignored.
- evidence: read
- severity: low
- size: line
- cause: parsed names registered without checking reserved unquoted identifiers
- confidence: sure

## Container conditions accept negated media types
- where: packages/svg/src/stylesheets/container.ts:99 (oneQueryHolds)
- scenario: Any root size container activates `@container not print { rect { fill: red } }` because the evaluator compares print to the default screen media type. Container conditions have no media-type branch, so this prelude should never activate the rule.
- evidence: read
- severity: low
- fix: packages/svg/src/stylesheets/media.ts
- size: design
- cause: media-query grammar reused for container conditions
- confidence: sure

## Escaped selector() names fail supports tests
- where: packages/svg/src/stylesheets/condition.ts:90 (inParens)
- scenario: `evaluateSupports('s\\65 lector(rect)', { selector: s => s === 'rect' })` returns false without invoking the callback. The function name decodes to selector and should reach the same callback as `selector(rect)`.
- evidence: read
- severity: low
- size: function
- cause: function names parsed with a raw identifier regex
- confidence: sure

## Shadow selector arguments are omitted from public specificity calculations
- where: packages/svg/src/stylesheets/specificity.ts:95 (pseudoClassSpecificity)
- scenario: The exported `specificity(':host(.active)')` reports `[0, 1, 0]` instead of `[0, 2, 0]`. The host pseudo-class has its own class weight and also adds the weight of its argument. The same omission drops the argument of `::slotted(.active)`, leaving only the pseudo-element's weight.
- evidence: read
- severity: low
- size: function
- cause: shadow selector functions treated as ordinary pseudo-classes and pseudo-elements
- confidence: sure

## Files read

packages/svg/src/stylesheets/condition.ts
packages/svg/src/stylesheets/container.ts
packages/svg/src/stylesheets/cssScan.ts
packages/svg/src/stylesheets/cssTokens.ts
packages/svg/src/stylesheets/media.ts
packages/svg/src/stylesheets/mediaFeatures.ts
packages/svg/src/stylesheets/specificity.ts
packages/svg/src/stylesheets/stylesheet.ts
packages/svg/src/stylesheets/supports.ts
packages/svg/src/stylesheets/viewportUnits.ts

<!-- done: 15 findings, files read: 10 -->
