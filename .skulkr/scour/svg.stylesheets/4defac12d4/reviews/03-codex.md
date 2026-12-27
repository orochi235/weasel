## A malformed string swallows later stylesheet rules
- where: packages/svg/src/stylesheets/cssTokens.ts:53 (stringToken)
- scenario: An unterminated quoted value followed by a raw newline, a semicolon, a closing brace, and a valid rect rule consumes those later tokens as string contents. CSS ends the bad string at the newline and can recover the subsequent rule.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw newlines never terminate strings
- confidence: sure

## Escaped container names cannot be matched
- where: packages/svg/src/stylesheets/container.ts:87 (oneQueryHolds)
- scenario: A root declaring `container: m\61 in / size` passes name validation, but its names are stored as raw whitespace-separated pieces. A matching `@container main (width > 100px)` never activates above 100px. An escaped spelling in the query also fails to resolve to the same identifier.
- evidence: read
- severity: low
- fix:
- size: function
- cause: matching raw text instead of decoded identifier tokens
- confidence: sure

## Escaped CSS-wide keywords pass container-name validation as ordinary names
- where: packages/svg/src/stylesheets/container.ts:36 (isContainerLonghandInvalid)
- scenario: After `container-name: main`, a declaration of `container-name: sidebar \6e one` should be dropped because the name list contains the reserved keyword none. It passes validation and replaces main, disabling queries that target main.
- evidence: read
- severity: low
- fix:
- size: line
- cause: reserved-word checks use the raw spelling
- confidence: sure

## Container queries can match unsupported media features
- where: packages/svg/src/stylesheets/container.ts:87 (oneQueryHolds)
- scenario: With a root size container, `@container (width > 100px) and (dynamic-range: standard)` can apply above 100px even though the container cannot answer dynamic-range. The condition is evaluated against the default media environment.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: incomplete feature blacklist before media evaluation
- confidence: sure

## Empty container conditions activate guarded rules
- where: packages/svg/src/stylesheets/container.ts:87 (oneQueryHolds)
- scenario: With a root declaring `container: card / size`, both `@container card { rect { fill: red } }` and `@container { rect { fill: red } }` apply. Neither has the required condition, but both pass an empty string to the media-list evaluator, where empty input means match.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reuse of empty media-list semantics
- confidence: sure

## A comment-only layer prelude drops an anonymous layer
- where: packages/svg/src/stylesheets/stylesheet.ts:105 (layerNames)
- scenario: `@layer /* base styles */ { rect { fill: red } }` should create an anonymous layer and apply the rect rule. The nonempty raw prelude is parsed as a name, whose token list is empty, so the layer block is ignored.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: raw emptiness check before ignoring comments
- confidence: sure

## A direct supports test succeeds for unread font properties
- where: packages/svg/src/stylesheets/supports.ts:52 (isHonoredDeclaration)
- scenario: `@supports (line-height: normal) { rect { fill: red } }` applies even though the parser explicitly identifies line-height as unread. The allowance for resets emitted by a supported shorthand also applies to an explicit longhand test.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shorthand reset exception applied to explicit longhands
- confidence: sure

## Supports selector tests accept a comma-separated selector list
- where: packages/svg/src/stylesheets/supports.ts:30 (evaluateSupports)
- scenario: In an SVG stylesheet, `@supports selector(rect, circle) { rect { fill: red } }` passes the list verbatim to Element.matches, which accepts a selector list. The selector() feature test requires one complex selector, so the guarded rule should stay inactive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selector-list validation reused for a single selector
- confidence: sure

## Escaped identifiers in media features and units are rejected
- where: packages/svg/src/stylesheets/media.ts:109 (tokenize)
- scenario: `@media (min-w\69 dth: 200px)` should match a 300px viewport because the escaped feature name decodes to min-width. The feature tokenizer rejects the backslash. A dimension such as `200p\78` is rejected for the same reason.
- evidence: read
- severity: low
- fix:
- size: function
- cause: feature lexer does not decode CSS escapes
- confidence: sure

## Comments change the selector tested by supports
- where: packages/svg/src/stylesheets/supports.ts:28 (evaluateSupports)
- scenario: A caller whose selector checker accepts `rect.active` as a supported compound receives `rect .active` for `selector(rect/**/.active)`. A stylesheet rule written as `rect/**/.active` goes through selectorText and retains the compound's meaning. The feature test should ask about that same compound.
- evidence: read
- severity: medium
- fix: packages/svg/src/stylesheets/stylesheet.ts
- size: design
- cause: comments globally replaced with whitespace before parsing selectors
- confidence: sure

## Escaped priority text is mistaken for an important annotation
- where: packages/svg/src/stylesheets/cssScan.ts:107 (parseDeclaration)
- scenario: `font-family: Rock\!important; font-family: serif` should leave serif as the later normal declaration. The first value is a single escaped identifier, but the suffix regex strips its literal `!important` and promotes the truncated value above serif. Conversely, a genuine annotation written `!\69 mportant` is missed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: priority detection ignores CSS token boundaries and escapes
- confidence: sure

## Container breakpoints in em ignore the container's font size
- where: packages/svg/src/stylesheets/container.ts:87 (oneQueryHolds)
- scenario: For a 400px root size container with `font-size: 20px`, `@container (min-width: 24em)` should test against 480px and fail. The shared media evaluator uses its initial 16px font size for em and applies the rule at 384px.
- evidence: read
- severity: medium
- fix: packages/svg/src/stylesheets/media.ts, packages/svg/src/cascade/cascade.ts
- size: design
- cause: media-query font metrics reused for container-relative lengths
- confidence: sure

## A property name inside a style query can suppress a matching size alternative
- where: packages/svg/src/stylesheets/container.ts:94 (oneQueryHolds)
- scenario: On a 400px root size container, `@container style(--color: red) or (min-width: 300px)` should apply through its size branch. The same expression using `--theme` reaches boolean evaluation and matches. Merely using `--color` causes the entire prelude to be rejected by the media-feature blacklist.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: media-feature detection scans raw function arguments
- confidence: sure

## Media feature lengths written with calc never match
- where: packages/svg/src/stylesheets/media.ts:109 (tokenize)
- scenario: `@media (min-width: calc(30em + 20px))` should match a 600px viewport under the evaluator's 16px initial font size. The tokenizer fails at calc's opening parenthesis, so the valid length produces an unknown result.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: range operands allow scalar tokens only
- confidence: sure

## Integer media features accept fractional token spellings
- where: packages/svg/src/stylesheets/media.ts:144 (rangeValue)
- scenario: `@media (min-color: 8.0)` applies at the default color depth of 8. The color feature requires an integer token, so `8.0` should fail even though its parsed numeric value equals 8.
- evidence: read
- severity: low
- fix:
- size: function
- cause: integer validation loses the source token's numeric type
- confidence: sure

## Escaped supports function names never reach the selector checker
- where: packages/svg/src/stylesheets/condition.ts:85 (inParens)
- scenario: `@supports sel\65 ctor(rect) { rect { fill: red } }` should test the same selector as `selector(rect)`. The identifier regex stops at the escape and rejects the condition before the checker can see it. A general-enclosed function named with a double hyphen or a non-ASCII identifier can likewise make an otherwise true disjunction fail to parse.
- evidence: read
- severity: low
- fix: packages/svg/src/stylesheets/media.ts
- size: function
- cause: condition function names are parsed with an ASCII prefix regex
- confidence: sure

## Column combinators erase the left type's specificity
- where: packages/svg/src/stylesheets/specificity.ts:75 (weigh)
- scenario: Calling the exported `specificity('col || td')` returns `[0, 0, 1]` instead of `[0, 0, 2]`. In CSS's column combinator, col and td are both type selectors. The first pipe is treated as a namespace separator.
- evidence: read
- severity: low
- fix:
- size: line
- cause: a one-token namespace check conflates the double-pipe combinator
- confidence: sure

## Slotted selector arguments add no specificity
- where: packages/svg/src/stylesheets/specificity.ts:71 (weigh)
- scenario: Calling the exported `specificity('::slotted(.active)')` returns `[0, 0, 1]` instead of `[0, 1, 1]`. The slotted pseudo-element contributes one type and its argument contributes its own specificity.
- evidence: read
- severity: low
- fix:
- size: line
- cause: functional pseudo-elements are all weighed without their arguments
- confidence: sure

## An invalid bare keyframes name can override its valid quoted namesake
- where: packages/svg/src/stylesheets/stylesheet.ts:187 (readBlock)
- scenario: Put `@keyframes "none" { to { opacity: 0 } }` before `@keyframes none { to { opacity: 1 } }`. Both are passed to the keyframes callback under the same name and the later body wins in the document collector. Bare none is forbidden as a keyframes identifier, so the quoted definition should stand.
- evidence: read
- severity: low
- fix:
- size: line
- cause: keyframes names are accepted without checking reserved identifiers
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
