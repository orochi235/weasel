## A trailing comma makes an otherwise false container query match
- where: packages/svg/src/stylesheets/container.ts:84 (containerQueryHolds)
- scenario: A 400px size container sees `@container (width > 900px), { rect { fill: red } }`. The empty branch reaches the media evaluator, where an empty list matches, so the rect becomes red despite having no matching container condition. An empty container prelude or a matching name alone likewise passes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: media empty-list semantics reused for container branches
- confidence: sure

## Container queries accept media types and non-size media features
- where: packages/svg/src/stylesheets/container.ts:87 (oneQueryHolds)
- scenario: On a size container, `@container not print { rect { fill: red } }` matches the synthetic screen media type. `@container (not (scripting: enabled))` also matches. Neither query asks a supported container size condition.
- evidence: read
- severity: medium
- fix: packages/svg/src/stylesheets/media.ts
- size: design
- cause: media query grammar and feature table reused with an incomplete blacklist
- confidence: sure

## Escaped container names validate but cannot be queried by their decoded name
- where: packages/svg/src/stylesheets/container.ts:63 (queryContainerOf)
- scenario: A root with `container: c\61 rd / size` passes validation as the identifier `card`. The reader splits the raw value into two names, so `@container card (width > 1px)` fails. Even a simple escape without whitespace on the declaration side is retained literally, and the query side does not parse escapes either.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw name splitting after token-based validation
- confidence: sure

## Adding scroll-state disables a valid size container
- where: packages/svg/src/stylesheets/container.ts:61 (queryContainerOf)
- scenario: A root declaring `container-type: inline-size scroll-state` passes the longhand validator but fails `@container (inline-size > 1px)`. Adding scroll-state should leave its inline-size containment available.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exact type string comparison rejects combined flags
- confidence: sure

## Escaped important keywords lose cascade priority
- where: packages/svg/src/stylesheets/cssScan.ts:113 (parseDeclaration)
- scenario: In `rect { fill: red !\69 mportant; fill: blue }`, the escaped identifier is CSS's important keyword. The parser leaves it in the value and never flags the declaration as important, so the blue declaration wins.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw suffix regex instead of declaration tokens
- confidence: sure

## A newline in a bad string swallows later rules
- where: packages/svg/src/stylesheets/cssTokens.ts:53 (stringToken)
- scenario: In a style sheet with `rect { font-family: "broken` followed by a literal newline then `; fill: red } circle { fill: blue }`, the unescaped newline should end the bad string so the scanner can find the later declarations and rules. The token instead consumes through EOF, hiding all the separators and braces.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing bad-string newline termination
- confidence: sure

## Container query em thresholds use the media initial font size
- where: packages/svg/src/stylesheets/container.ts:99 (oneQueryHolds)
- scenario: A 400px-wide root declaring `font-size: 20px; container-type: size` matches `@container (min-width: 24em)` because the media evaluator uses 16px and compares against 384px. The container's computed font size puts the threshold at 480px.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/cascade.ts, packages/svg/src/stylesheets/media.ts
- size: design
- cause: media and container queries share the initial-font evaluation context
- confidence: sure

## Double-hyphen container names cannot be selected
- where: packages/svg/src/stylesheets/container.ts:68 (oneQueryHolds)
- scenario: `container: --card / size` passes the declaration checker and records the name. `@container --card (width > 1px)` fails because the query name regex allows at most one leading hyphen before a letter and the remaining media path rejects the prelude.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: separate query identifier grammar
- confidence: sure

## Keyframes inside a false container query override active keyframes
- where: packages/svg/src/stylesheets/stylesheet.ts:188 (readBlock)
- scenario: Define `@keyframes fade` at sheet level, then redefine it inside `@container (width > 900px)` on a 400px root. A rect's unconditional `animation: fade 1s` uses the second body. The keyframes callback loses the enclosing conditions, and the cascade stores the last definition. The false branch should leave the first body active.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/cascade.ts, packages/svg/src/cssAnimation/cssAnimation.ts
- size: design
- cause: enclosing queries retained on style rules only
- confidence: sure

## Comments make an anonymous layer disappear
- where: packages/svg/src/stylesheets/stylesheet.ts:105 (layerNames)
- scenario: `@layer /* vendor styles */ { rect { fill: red } }` drops the entire block. A comment-only prelude should open an anonymous layer just like a whitespace-only prelude.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: anonymous layer detection checks unprocessed text
- confidence: sure

## An import at EOF is never reported
- where: packages/svg/src/stylesheets/stylesheet.ts:139 (parseRuleList)
- scenario: A sheet containing only `@import "theme.css"` ends without the trailing semicolon. CSS ends the at-rule at EOF, but the parser never hands the pending statement to its warning path, so the caller gets no notice that the sheet was skipped.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending at-rule discarded at EOF
- confidence: sure

## Selector support tests accept selector lists
- where: packages/svg/src/stylesheets/supports.ts:30 (evaluateSupports)
- scenario: `@supports selector(rect, circle) { rect { fill: red } }` applies in the SVG importer because its checker calls `Element.matches`, which accepts a selector list. The selector support function takes a single complex selector, so a top-level comma should make the test fail.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: list-capable selector callback used without checking function grammar
- confidence: sure

## CSS escapes in condition keywords and function names are rejected
- where: packages/svg/src/stylesheets/condition.ts:85 (inParens)
- scenario: `@supports s\65 lector(rect) { rect { fill: red } }` never calls the selector checker even though the function token decodes to `selector`. Escaped boolean keywords likewise fail the raw keyword matcher.
- evidence: read
- severity: low
- fix: packages/svg/src/stylesheets/media.ts
- size: design
- cause: raw condition grammar bypasses CSS identifier tokens
- confidence: sure

## Media feature names and units do not decode CSS escapes
- where: packages/svg/src/stylesheets/media.ts:107 (tokenize)
- scenario: `(min-\77 idth: 600px)` fails for an 800px viewport despite decoding to `min-width`. The same happens with an escaped `px` unit. The condition reaches the feature parser, where a raw regex rejects the escape.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dedicated feature lexer omits CSS escape handling
- confidence: sure

## Calculated media breakpoints never match
- where: packages/svg/src/stylesheets/media.ts:144 (rangeValue)
- scenario: At 800px, `@media (min-width: calc(40em + 100px))` should match a 740px threshold under the evaluator's 16px initial font. The feature lexer rejects the calculation and the whole condition stays unknown.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/lengths.ts
- size: design
- cause: range value parser only accepts literal tokens
- confidence: sure

## A decimal or exponent is accepted for an integer-only media feature
- where: packages/svg/src/stylesheets/media.ts:158 (rangeValue)
- scenario: `(color: 8.0)` and `(color: 8e0)` match an 8-bit color environment. These are CSS number tokens with number type, so an integer-only feature should reject them even when the resulting numeric value is integral.
- evidence: read
- severity: low
- fix:
- size: function
- cause: numeric conversion erases the CSS token's integer type
- confidence: sure

## The column combinator erases the type to its left from specificity
- where: packages/svg/src/stylesheets/specificity.ts:77 (weigh)
- scenario: The exported `specificity('col||td')` returns `[0,0,1]`. Both `col` and `td` are type selectors and the column combinator has zero weight, so the result should be `[0,0,2]`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: first pipe of the column combinator mistaken for a namespace separator
- confidence: sure

## An unsupported container feature vetoes a true size branch
- where: packages/svg/src/stylesheets/container.ts:95 (oneQueryHolds)
- scenario: On a 400px size container, `@container (color) or (width > 100px)` fails before the width test runs. The unsupported feature is an unknown leaf, and the true size branch should make the OR true, just as with an unrecognized name that misses the blacklist.
- evidence: read
- severity: medium
- fix: packages/svg/src/stylesheets/media.ts
- size: design
- cause: whole-condition blacklist bypasses boolean evaluation
- confidence: sure

## A reserved bare keyframes name can override a valid quoted name
- where: packages/svg/src/stylesheets/stylesheet.ts:187 (readBlock)
- scenario: Put `@keyframes "none"` before `@keyframes none` and set a rect's `animation-name: "none"`. The invalid bare name is registered under the same key and replaces the quoted animation's body. The bare name should be rejected.
- evidence: read
- severity: low
- fix:
- size: line
- cause: keyframes name validation ignores reserved unquoted identifiers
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

<!-- done: 19 findings, files read: 10 -->
