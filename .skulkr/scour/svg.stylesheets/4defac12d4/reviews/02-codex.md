## An unclosed quote can swallow valid declarations and subsequent rules
- where: packages/svg/src/stylesheets/cssTokens.ts:56 (stringToken)
- scenario: A rule has `font-family: "Broken` followed by an unescaped newline, a semicolon, and `fill: red`. The tokenizer consumes the semicolon, fill and closing brace as string content. CSS ends the bad string at the newline and resumes declaration parsing after the semicolon.
- evidence: read
- severity: medium
- fix: packages/svg/src/stylesheets/cssScan.ts
- size: function
- cause: string scanning ignores unescaped newlines
- confidence: sure

## Escaped important keywords lose their cascade priority
- where: packages/svg/src/stylesheets/cssScan.ts:113 (parseDeclaration)
- scenario: In `rect { fill: red !\69mportant } rect { fill: blue }`, CSS decodes the identifier after `!` to `important`. The raw suffix regex leaves it in the paint value, so the parser fails to give red priority over blue.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw suffix matching without identifier decoding
- confidence: sure

## Size-plus-scroll-state declarations disable size queries
- where: packages/svg/src/stylesheets/container.ts:62 (queryContainerOf)
- scenario: With `container-type: inline-size scroll-state` on the root, `@container (inline-size > 100px)` should apply at 300px. The declaration validates, but the size-container reader rejects the combined value and the rule never applies.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whole-value comparison instead of finding the size keyword
- confidence: sure

## Container queries accept device features outside the size feature set
- where: packages/svg/src/stylesheets/container.ts:95 (oneQueryHolds)
- scenario: On a root with `container-type: size`, `@container (dynamic-range: standard)` applies its fill even though dynamic range is a media feature and supplies no container size condition. The regex misses it and the media evaluator answers it from the default device.
- evidence: read
- severity: medium
- fix: packages/svg/src/stylesheets/media.ts
- size: function
- cause: media feature blacklist in place of a container feature allowlist
- confidence: sure

## A missing container condition activates its rules
- where: packages/svg/src/stylesheets/container.ts:99 (oneQueryHolds)
- scenario: With a root declared `container: card / size`, both `@container card { rect { fill: red } }` and `@container { rect { fill: red } }` apply. Both lack the required condition, but the media evaluator treats the empty query as matching.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty media-list semantics reused for a container condition
- confidence: sure

## Escaped container names do not match their decoded names
- where: packages/svg/src/stylesheets/container.ts:63 (queryContainerOf)
- scenario: The root declares `container: c\61 rd / size`, and a descendant is styled by `@container card (width > 100px)`. Validation understands the escape, but the container reader splits its raw spelling at the escape terminator and finds no name equal to `card`. Escapes in the query name also fail the separate name regex.
- evidence: read
- severity: low
- fix:
- size: function
- cause: container-name matching bypasses identifier tokens
- confidence: sure

## Container query lengths use a fixed 16px em
- where: packages/svg/src/stylesheets/container.ts:99 (oneQueryHolds)
- scenario: A 300px root with `font-size: 20px; container-type: size` matches `@container (width > 16em)` because the media reader compares against 256px. A size query resolves em against the query container, making the threshold 320px.
- evidence: read
- severity: medium
- fix: packages/svg/src/stylesheets/media.ts, packages/svg/src/cascade/cascade.ts
- size: design
- cause: container conditions reuse media's initial font metrics
- confidence: sure

## Calc expressions in media range values never match
- where: packages/svg/src/stylesheets/media.ts:144 (rangeValue)
- scenario: `@media (min-width: calc(30em + 10px))` should apply at 600px with the default initial font size. The media tokenizer cannot represent the function and the whole feature becomes unknown.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: feature values limited to bare numbers and ratios
- confidence: sure

## Boolean dynamic-range tests match the default standard display
- where: packages/svg/src/stylesheets/mediaFeatures.ts:22 (dynamicRange)
- scenario: `@media (dynamic-range)` and `@media (video-dynamic-range)` apply with the default standard range. These features are false in boolean context at standard range and true at high range. The discrete feature has no false value set.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing boolean off value
- confidence: sure

## A comment in an anonymous layer prelude drops the entire layer
- where: packages/svg/src/stylesheets/stylesheet.ts:106 (layerNames)
- scenario: `@layer /* theme overrides */ { rect { fill: red } }` should create an anonymous layer and apply red when no higher-ranked rule sets fill. The raw prelude is nonempty, but its comment-stripped token list is empty. The layer name parser rejects it and skips the block.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: checking prelude emptiness before ignoring comments
- confidence: sure

## An import at the end of a stylesheet goes unreported without a terminating semicolon
- where: packages/svg/src/stylesheets/stylesheet.ts:145 (parseRuleList)
- scenario: A standalone stylesheet contains only `@import url(theme.css)`, with EOF ending the at-rule. CSS accepts the EOF-terminated at-rule and the importer promises a warning for it. The loop exits without dispatching the pending statement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: statement dispatch requires a semicolon token
- confidence: sure

## Comments can make a supported selector fail its supports test
- where: packages/svg/src/stylesheets/supports.ts:28 (evaluateSupports)
- scenario: Supply the stylesheet selector validator to both paths and guard a rule with `@supports selector(rect./**/active)`. Style rules normalize that selector to `rect.active`, which is valid. Supports inserts a space between the dot and the class name and the same validator rejects it.
- evidence: read
- severity: low
- fix: packages/svg/src/stylesheets/stylesheet.ts
- size: function
- cause: declaration-style comment normalization applied to selector arguments
- confidence: sure

## Escaped media feature names are treated as unknown
- where: packages/svg/src/stylesheets/media.ts:107 (tokenize)
- scenario: `@media (min-\77 idth: 200px)` uses the CSS identifier `min-width` and should match the default 300px viewport. The feature tokenizer rejects the backslash, so the rule never applies.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw ASCII token patterns bypass CSS escape decoding
- confidence: sure

## Media ranges accept malformed CSS dimension tokens
- where: packages/svg/src/stylesheets/media.ts:107 (tokenize)
- scenario: A typo in `@media (min-width: 300.px)` still applies the rule at 300px. CSS tokenizes that spelling as a number, a dot and an identifier, so the range should fail. The regex consumes it as one dimension and parseFloat produces 300.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric token pattern allows a decimal point without fractional digits
- confidence: sure

## The column combinator erases the specificity of the preceding type
- where: packages/svg/src/stylesheets/specificity.ts:77 (weigh)
- scenario: Computing specificity for the Selectors 4 complex selector `col || td` returns two type points, but the equivalent compact spelling `col||td` returns one. Both selectors contain two type selectors. A stylesheet client that accepts column selectors receives different cascade weights depending on spacing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: any adjacent pipe is treated as a namespace separator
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
