## Container queries can match media-only features
- where: packages/svg/src/stylesheets/container.ts:95 (oneQueryHolds)
- scenario: A root size container makes `@container (dynamic-range: standard)` apply to its descendants because the media evaluator finds the default dynamic range. A size container cannot answer that feature.
- evidence: read
- severity: medium
- fix: packages/svg/src/stylesheets/media.ts
- size: function
- cause: incomplete text blacklist in front of the media evaluator
- confidence: sure

## An unsupported container feature suppresses a matching alternative
- where: packages/svg/src/stylesheets/container.ts:95 (oneQueryHolds)
- scenario: On a 400px inline-size container, `@container (width > 200px) or (height > 200px)` drops the whole rule. The width branch is true even though the container cannot answer the height branch. The same early rejection affects an alternative mentioning an unsupported media feature such as `hover`.
- evidence: read
- severity: medium
- fix: packages/svg/src/stylesheets/media.ts
- size: function
- cause: feature eligibility is checked for the full condition before evaluating its branches
- confidence: sure

## Combined size and scroll-state containers lose their size queries
- where: packages/svg/src/stylesheets/container.ts:58 (queryContainerOf)
- scenario: A root with `container-type: inline-size scroll-state` passes the declaration validator, but its children miss an otherwise matching width query. The additional scroll-state capability should leave inline-size queries available.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: size capability is tested by exact value equality
- confidence: sure

## Escaped container names fail to match their decoded spelling
- where: packages/svg/src/stylesheets/container.ts:58 (queryContainerOf)
- scenario: The valid root declaration `container: c\61rd / size` passes name validation, but `@container card (width > 100px)` cannot find it because the cascade consumer stores the raw spelling. An escaped name in the query similarly bypasses token-based decoding.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: validation decodes identifier tokens while lookup uses raw strings
- confidence: sure

## A name without a container condition matches every descendant
- where: packages/svg/src/stylesheets/container.ts:88 (oneQueryHolds)
- scenario: With `container: card / size`, the malformed rule `@container card { rect { fill: red } }` applies because consuming the name leaves an empty string and the media evaluator matches an empty list. A named container query requires a condition.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: empty media-list semantics reused for a mandatory condition
- confidence: sure

## A malformed CSS string can consume all following rules
- where: packages/svg/src/stylesheets/cssTokens.ts:53 (stringToken)
- scenario: In a multiline SVG stylesheet a declaration such as `font-family: "Broken` followed by a newline, a closing brace, and a second rule consumes the rest of the stylesheet as one string when no quote follows. CSS ends a bad string at its unescaped newline, allowing the following rule to be parsed.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: unescaped newlines do not terminate string tokens
- confidence: sure

## Escaped important keywords lose declaration priority
- where: packages/svg/src/stylesheets/cssScan.ts:107 (parseDeclaration)
- scenario: In `fill: red !\69mportant; fill: blue`, CSS decodes the identifier after the bang to `important` and makes red win. The scanner leaves the suffix in the color value, so the red declaration cannot win.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: importance is recognized by a raw text regex
- confidence: sure

## A comment-only anonymous layer prelude drops the layer's rules
- where: packages/svg/src/stylesheets/stylesheet.ts:105 (layerNames)
- scenario: `@layer /* theme defaults */ { rect { fill: red } }` should define an anonymous layer. The raw prelude is nonempty, but its only segment has zero tokens, so the entire block is skipped.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: anonymous-layer detection runs before comments are discarded
- confidence: sure

## Layer names accept CSS-wide keywords and give invalid rules cascade priority
- where: packages/svg/src/stylesheets/stylesheet.ts:112 (layerSegments)
- scenario: `@layer base { rect { fill: blue } } @layer initial { rect { fill: red } }` makes red win. The CSS-wide keyword `initial` cannot be a layer name, so the second block should be dropped.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: layer name parsing validates the token class but omits custom identifier restrictions
- confidence: sure

## An import at the end of a sheet goes unreported without its semicolon
- where: packages/svg/src/stylesheets/stylesheet.ts:139 (parseRuleList)
- scenario: A style element containing only `@import "theme.css"` is valid at EOF and the importer promises a warning when it omits the imported rules. The loop reaches EOF without sending the at-rule to `readStatement`, leaving the omission silent.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: pending statement is only handled upon a semicolon
- confidence: sure

## Supports selector tests can acquire a descendant combinator from a comment
- where: packages/svg/src/stylesheets/supports.ts:28 (evaluateSupports)
- scenario: `@supports selector(rect/**/circle)` sends `rect circle` to the selector validator, which accepts a descendant selector. The original has two adjacent type tokens and is invalid. The same comment in an ordinary style selector is preserved by `selectorText`.
- evidence: read
- severity: medium
- fix: packages/svg/src/stylesheets/stylesheet.ts, packages/svg/src/stylesheets/condition.ts
- size: function
- cause: comments in selector arguments are normalized as value whitespace before dispatch
- confidence: sure

## Escaped media identifiers are treated as unknown
- where: packages/svg/src/stylesheets/media.ts:109 (tokenize)
- scenario: An SVG testing `(prefers-color-scheme: d\61rk)` against a dark environment misses its rule even though the value token decodes to `dark`. The typed-query grammar also rejects escapes in a media type.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: media feature and type parsing bypass identifier tokenization and decoding
- confidence: sure

## Uppercase media environments do not match their media types
- where: packages/svg/src/stylesheets/media.ts:253 (evaluateQuery)
- scenario: `parseSvg(svg, { media: { type: 'PRINT' } })` fails to apply `@media print`. The declared media type is a string and CSS media types compare case-insensitively. Query text is lowercased but the override is compared unchanged.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: case normalization is applied to only one side
- confidence: sure

## Calculated media lengths never match
- where: packages/svg/src/stylesheets/media.ts:109 (tokenize)
- scenario: At 800px, `@media (min-width: calc(40rem + 20px))` should match the 660px threshold. The media tokenizer cannot consume the calculation, returning unknown and dropping the rule.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: range values accept primitive tokens only
- confidence: sure

## Container em thresholds always use the media-query font size
- where: packages/svg/src/stylesheets/container.ts:99 (oneQueryHolds)
- scenario: With a 400px root size container and `font-size: 32px`, `@container (width > 20em)` applies because the shared media calculation uses 320px. Container query em units use the container's computed font size, making this threshold 640px.
- evidence: read
- severity: medium
- fix: packages/svg/src/stylesheets/media.ts, packages/svg/src/cascade/cascade.ts
- size: design
- cause: container query evaluation omits container font metrics
- confidence: sure

## A named container condition can use a media type
- where: packages/svg/src/stylesheets/container.ts:99 (oneQueryHolds)
- scenario: With `container: card / size`, `@container card screen { rect { fill: red } }` applies because the remaining text is a matching media type. The container condition grammar admits a size or style condition there, so this block should be skipped.
- evidence: read
- severity: low
- fix: packages/svg/src/stylesheets/media.ts
- size: function
- cause: container conditions are evaluated as complete media queries
- confidence: sure

## Escaped selector function names make valid supports tests fail
- where: packages/svg/src/stylesheets/condition.ts:85 (inParens)
- scenario: `@supports s\65lector(rect)` should query support for the selector `rect`. CSS tokenization names this function `selector`, but the condition cursor stops at the backslash and rejects the entire test.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: condition function names use a raw identifier regex
- confidence: sure

## Supports selector tests accept top-level selector lists
- where: packages/svg/src/stylesheets/supports.ts:30 (evaluateSupports)
- scenario: `@supports selector(rect, circle)` guards a rule. The SVG cascade's selector callback uses `matches()`, which accepts a list, so the guard passes. The CSS feature query takes one complex selector, while a comma within a construct such as `selector(:is(rect, circle))` is valid.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: a general selector-list validator is called without a single-selector check
- confidence: sure

## An invalid unquoted keyframes name can replace a valid quoted definition
- where: packages/svg/src/stylesheets/stylesheet.ts:187 (readBlock)
- scenario: A sheet declares `@keyframes "initial" { to { opacity: 0 } }` followed by `@keyframes initial { to { opacity: 1 } }` and uses `animation-name: "initial"`. The last definition overwrites the first by decoded name, even though the unquoted CSS-wide keyword is prohibited as a keyframes name.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: generic name parsing omits keyframes name restrictions
- confidence: sure

## Specificity omits selector arguments of shadow-tree selectors
- where: packages/svg/src/stylesheets/specificity.ts:70 (weigh)
- scenario: A caller of the exported specificity utility gets `[0, 1, 0]` for `:host(.active)` and `[0, 0, 1]` for `::slotted(.active)`. Each selector must add the argument's class weight to its own, yielding `[0, 2, 0]` and `[0, 1, 1]` respectively.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: selector arguments are counted only for a subset of functional selectors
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

<!-- done: 20 findings, files read: 10 -->
