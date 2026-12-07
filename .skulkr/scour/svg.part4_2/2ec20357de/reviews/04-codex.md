## SMIL gradient stop offset animations reject percentage values
- where: packages/svg/src/smilValues.ts:20 (smilKind)
- scenario: A gradient stop animates offset with values="0%;100%". The offset is classified as a bare number and both percentage values fail parsing, so the track is dropped instead of moving the stop from 0 to 1.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: offset uses the bare-number reader
- confidence: sure

## SMIL point-list animations can throw on large paths
- where: packages/svg/src/smilValues.ts:56 (numberList)
- scenario: A generated polyline animation supplies a valid sign-delimited points value with hundreds of thousands of coordinates in one token. The spread into Array.push exceeds the engine's argument limit and aborts import instead of parsing the list.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: unbounded argument spread
- confidence: sure

## Paced SMIL list animations can throw on large arrays
- where: packages/svg/src/smilValues.ts:108 (distance)
- scenario: Two large, matching polyline points lists use ordinary comma separators and calcMode="paced". After parsing succeeds, computing the distance spreads hundreds of thousands of entries into Math.hypot and throws instead of timing the animation.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: unbounded argument spread
- confidence: sure

## Long SMIL dash tracks can throw during normalization
- where: packages/svg/src/smilValues.ts:86 (withNoneAsZeros)
- scenario: A generated stroke-dasharray animation has hundreds of thousands of semicolon-separated samples. Computing the longest sample spreads every length into Math.max and can throw instead of importing the samples.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: unbounded argument spread
- confidence: sure

## Escaped functional pseudo-class names get the wrong specificity
- where: packages/svg/src/specificity.ts:71 (specificity)
- scenario: In an SVG stylesheet, an earlier rule using :w\68 ere(#target) can beat a later universal rule. The escaped name denotes :where() and should contribute zero, but the raw-name lookup counts it as a pseudo-class.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: pseudo-class dispatch uses undecoded identifier
- confidence: sure

## Stylesheet parsing rewrites literal HTML comment markers in CSS strings
- where: packages/svg/src/stylesheet.ts:92 (parseStylesheet)
- scenario: A stylesheet in an SVG CDATA section contains `[data-label="a-->b"] { fill: red }`. The parser replaces the arrow inside the selector's quoted value with a space. The matching element loses the rule.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: wrapper stripping ignores strings
- confidence: sure

## A malformed selector list can still apply its valid branches
- where: packages/svg/src/stylesheet.ts:168 (parseRuleList)
- scenario: `rect, # { fill: red }` should be discarded as an invalid selector list. The parser creates independent rules and the valid rect branch still colors every rectangle.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade.ts
- size: function
- cause: selector-list branches validated independently
- confidence: sure

## Escaped selector punctuation can drop stylesheet rules
- where: packages/svg/src/stylesheet.ts:127 (parseRuleList)
- scenario: In `#a\;b { fill: red }`, the escaped semicolon is part of the ID selector for id="a;b". The parser treats it as the end of a statement, so the resulting rule targets b and misses the ID.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: prelude scanner ignores escapes
- confidence: sure

## Escaped commas are split into separate stylesheet selectors
- where: packages/svg/src/stylesheet.ts:168 (parseRuleList)
- scenario: `#a\,b { fill: red }` should match id="a,b". The selector-list split breaks at the escaped comma and can apply the rule to a b element instead.
- evidence: read
- severity: low
- fix: packages/svg/src/cssScan.ts
- size: function
- cause: list splitting ignores CSS escapes
- confidence: sure

## An unclosed outer supports group can be accepted as true
- where: packages/svg/src/supports.ts:24 (evaluateSupports)
- scenario: `@supports not ((fill:red) { rect { fill: red } }` applies its rules despite the missing outer parenthesis. The condition scanner mistakes the inner close for the outer close, falls back to a false declaration test for the truncated contents, and negates that to true.
- evidence: read
- severity: low
- fix: packages/svg/src/condition.ts, packages/svg/src/cssScan.ts
- size: function
- cause: EOF and a balanced close share a return value
- confidence: sure

## Outlined screen-pixel strokes scale when the exported SVG is resized
- where: packages/svg/src/strokeOutlineSvg.ts:117 (strokeOutlineXml)
- scenario: A 4px inner stroke or variable-width stroke is exported and the SVG is displayed at twice its authored scale. The visible filled outline grows to 8px. The non-scaling vector effect remains on the zero-width source stroke, where it cannot keep the visible outline at 4px.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: design
- cause: screen-space width baked into document-space fill geometry
- confidence: sure

## Outlined strokes replace custom marker colors with the line paint
- where: packages/svg/src/strokeOutlineSvg.ts:117 (strokeOutlineXml)
- scenario: A black variable-width line ends in a registered marker with a red fill and white outline. The SVG makes the whole marker black because its fill and outline geometry are unioned into the ribbon and emitted with one line paint.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: design
- cause: outline merges geometry with distinct paints
- confidence: sure

## Outlined marker-only strokes disappear on reimport
- where: packages/svg/src/strokeOutlineSvg.ts:167 (withOutlinedStroke)
- scenario: A path has stroke paint none, varying vertex widths, and a registered end marker with its own solid fill. Serialization moves its marker reference to the private namespace and writes the marker as a helper outline. Reimport ignores the helper and readStroke returns undefined because it sees neither paint nor public markers. The early return discards the private marker and width.
- evidence: read
- severity: medium
- fix: packages/svg/src/readPaint.ts, packages/svg/src/parse.ts
- size: function
- cause: private marker recovery requires an already recognized stroke
- confidence: sure

## Renaming the Weasel namespace prefix drops private gradients
- where: packages/svg/src/svgTag.ts:13 (tagOf)
- scenario: An XML writer rebinds the exported urn:weasel-js:svg namespace from wzl to w and renames the conic or mesh gradient elements accordingly. Their namespace URI is unchanged, but the gradient collector receives w:conicgradient instead of wzl:conicgradient, so the paint server disappears. Conversely, the literal wzl prefix admits those tags even if it is bound to an unrelated URI.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: extension dispatch identifies namespaces by prefix
- confidence: sure

## The document scene helper returns insertion order after nodes move
- where: packages/svg/src/testing/documentScene.ts:51 (contentOf)
- scenario: A test creates sibling nodes A and B and moves B ahead of A. contentOf still returns A then B because it iterates the node map. A test using the helper to verify tree order can miss an ordering regression.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: map insertion order substitutes for tree traversal
- confidence: sure

## Escaped cascade layer names make their rules disappear
- where: packages/svg/src/stylesheet.ts:105 (layerNames)
- scenario: `@layer th\\65 me { rect { fill: red } }` declares the valid layer theme. The raw name fails the identifier regex, so the entire block is dropped and the rectangle keeps its old fill.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: validation applies to raw instead of tokenized identifiers
- confidence: sure

## Finite SMIL values can produce infinite additive keys
- where: packages/svg/src/smilValues.ts:93 (addValues)
- scenario: A radius animation has from="1e308" and by="1e308". Both pass the finite input checks, but the addition produces Infinity and the importer places it in a sampled key.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: no finite check on arithmetic results
- confidence: sure

## CSS dash animations step between compatible dash patterns
- where: packages/svg/src/smilValues.ts:113 (sameShape)
- scenario: CSS keyframes run from stroke-dasharray: 3 to stroke-dasharray: 6 9. The one-entry list should repeat to 3 3, producing 4.5 6 halfway through a linearly eased animation. The importer treats the unequal raw lengths as non-interpolable and steps between the patterns.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation.ts
- size: function
- cause: dash pattern compatibility tested before list repetition
- confidence: sure

## Text strokes silently lose their calligraphic nib
- where: packages/svg/src/strokeAttrs.ts:69 (coreStrokeAttrs)
- scenario: A styled text run uses a stroke with a non-circular nib. The renderer tessellates the glyph strokes using that nib, but SVG save emits a uniform stroke and no nib metadata. Reopening the saved document also loses the nib.
- evidence: read
- severity: medium
- fix: packages/svg/src/serializeText.ts, packages/svg/src/alignedTextStroke.ts
- size: design
- cause: text stroke export omits variable-width stroke geometry and metadata
- confidence: sure

## Files read

packages/svg/src/smilValues.ts
packages/svg/src/specificity.ts
packages/svg/src/strokeAttrs.ts
packages/svg/src/strokeOutlineSvg.ts
packages/svg/src/styleAt.ts
packages/svg/src/stylesheet.ts
packages/svg/src/supports.ts
packages/svg/src/svgTag.ts
packages/svg/src/testing/documentScene.ts

<!-- done: 19 findings, files read: 9 -->
