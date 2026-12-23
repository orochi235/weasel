## A foreign namespace can impersonate Weasel paint servers
- where: packages/svg/src/svgTag.ts:28 (tagOf)
- scenario: An SVG declares xmlns:wzl="urn:other" and contains a wzl:conicGradient referenced by a fill. The element receives the same dispatch key as a real Weasel conic gradient and passes the gradient reader's recognized-tag check. The fill should use its fallback when the referenced element belongs to an unrelated namespace.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: foreign prefixes share the private dispatch key space
- confidence: sure

## A text layout callback that declines a node suppresses its fallback bounds
- where: packages/svg/src/textBounds.ts:28 (textInkBox)
- scenario: Export a short, narrow text box with wrap enabled and a long label, using textLayout: () => undefined, with its font loaded. The writer falls back to an unwrapped line, but auto-viewBox uses only the box and stroke allowance. The same export with the callback omitted measures the unwrapped line. A declining callback should give the same usable bounds as an omitted callback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: callback presence disables fallback measurement
- confidence: sure

## CSS white-space initial fails to reset preserved whitespace
- where: packages/svg/src/textWhitespace.ts:17 (preservesSpace)
- scenario: Import a group with style="white-space:pre" containing a text element with style="white-space:initial" and content "a  b". ownValue drops the CSS-wide keyword, so the lookup continues to the group and returns "a  b". The initial value is normal and should produce "a b".
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial and inheritance share an undefined parsed value
- confidence: sure

## A declaration feature test accepts a second declaration in its value
- where: packages/svg/src/supports.ts:27 (evaluateSupports)
- scenario: An SVG stylesheet guards a rule with @supports (font-family: Arial; color: red). parseDeclaration treats everything after the first colon as the value, and the font-family reader accepts every nonempty value. The guarded rules apply even though the parenthesized content contains two declarations and cannot be a true declaration feature test.
- evidence: read
- severity: low
- fix:
- size: function
- cause: feature test passes a declaration list to a single-declaration reader
- confidence: sure

## Font embedding aliases different fallback faces to the same name
- where: packages/svg/src/textModes.ts:89 (withTextMode)
- scenario: Under the substitute policy with Inter as the default, export regular labels requesting "Source Sans 3, Inter" and "Source Sans 3", with both individual families loaded and embeddable and no face registered under the full list string. The resolver substitutes Inter for the list and draws Source Sans 3 for the single family. The exporter declares both under Source Sans 3 at the same weight and style. The second rule replaces the first, and both labels select Source Sans 3. Each label should keep the face used for its layout.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: embedded face identity uses the first requested family instead of the selected face
- confidence: sure

## Automatic direction becomes fixed RTL when a mixed-paragraph label is reopened
- where: packages/svg/src/textAnchor.ts:10 (svgDirection)
- scenario: Serialize a text node with auto direction and the paragraphs "שלום" and "Hello", with bidi registered. SVG receives direction="rtl" on the root text and a per-line direction override for Hello in the unlaid path. On reimport, readText records the root direction as explicit RTL, and layout no longer derives the English paragraph's base direction. With start alignment this moves the English paragraph to the RTL start edge. The round trip should retain the automatic direction policy.
- evidence: read
- severity: medium
- fix: packages/svg/src/serializeText.ts, packages/svg/src/readText.ts
- size: design
- cause: resolved SVG direction doubles as the stored direction policy
- confidence: sure

## Files read

packages/svg/src/supports.ts
packages/svg/src/svgTag.ts
packages/svg/src/testing/documentScene.ts
packages/svg/src/testing/roundTrip.ts
packages/svg/src/textAnchor.ts
packages/svg/src/textBounds.ts
packages/svg/src/textLang.ts
packages/svg/src/textModes.ts
packages/svg/src/textOutlines.ts
packages/svg/src/textWhitespace.ts

<!-- done: 6 findings, files read: 10 -->
