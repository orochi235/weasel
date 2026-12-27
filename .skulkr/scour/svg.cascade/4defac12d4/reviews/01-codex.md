## Rebinding stylesheets leaves already-read elements on the previous cascade
- where: packages/svg/src/cascade/cascade.ts:75 (bindStylesheets)
- scenario: Read a rect under a narrow media environment, then bind the same document with a wider width that activates a different fill rule. Further reads of that rect still return the old fill because its cascade is cached independently of the sheet.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: element cache keyed without sheet identity
- confidence: sure

## The cascade disagrees with its override check on color:currentColor
- where: packages/svg/src/cascade/cascade.ts:288 (setsOwn)
- scenario: A text element uses fill:currentColor and a tspan sets color:currentColor. deriveStyle correctly inherits the text’s color, but setsOwnFill treats the tspan as repainting itself and gives the imported run an explicit fill. Changing the imported text’s fill consequently leaves that run with its old fill.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inconsistent handling of the color inheritance alias
- confidence: sure

## An important revert-layer can restore a normal declaration from the layer it rolls back
- where: packages/svg/src/cascade/cascade.ts:215 (cascadeWith)
- scenario: A rect has fill="blue" and the sheet contains @layer theme { rect { fill:red; fill:revert-layer !important } }. The rollback snapshot already contains the normal red declaration from theme, so red survives. Rolling back theme should expose the blue presentation attribute.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rollback snapshots cross importance without excluding the current layer
- confidence: sure

## The all shorthand silently fails to reset supported properties
- where: packages/svg/src/cascade/shorthands.ts:94 (longhandsOf)
- scenario: A red group contains a rect with style="all:initial". The cascade stores an unused all entry, and the rect still inherits red instead of starting with the initial black fill. Dropped-property reporting also skips all.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/dropped.ts
- size: function
- cause: missing shorthand expansion
- confidence: sure

## A switch drops drawable children in namespace-free SVG
- where: packages/svg/src/cascade/conditional.ts:41 (drawnChildren)
- scenario: Import <svg><switch><rect width="10" height="10"/></switch></svg>. The importer accepts a namespace-free root and would draw the rect directly under it, but the switch excludes the same rect and emits nothing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stricter namespace check than normal element dispatch
- confidence: sure

## Invalid line-height inside font overrides the previous valid font
- where: packages/svg/src/cascade/shorthands.ts:40 (fontLonghands)
- scenario: A text element uses style="font:italic 18px serif;font:24px/bad monospace". The line-height token is nonempty and has no validator, so the second shorthand resets the font to 24px monospace. CSS rejects the whole second declaration and retains italic 18px serif.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: line-height grammar is unchecked
- confidence: sure

## Font shorthand rejects a size in scientific notation
- where: packages/svg/src/cascade/shorthands.ts:15 (SIZE)
- scenario: A generated SVG writes style="font:1.6e1px sans-serif". The CSS length is 16px, which the font-size reader can parse, but the shorthand rejects it and loses the family and size together.
- evidence: read
- severity: low
- fix:
- size: line
- cause: size token pattern omits exponents
- confidence: sure

## text-decoration-line accepts style and color tokens
- where: packages/svg/src/cascade/shorthands.ts:83 (SHORTHANDS)
- scenario: A text element uses style="text-decoration-line:underline;text-decoration-line:red". Red is invalid for the line longhand, but the shorthand validator accepts it as a color and replaces the previous underline with an empty decoration.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: longhand validated against the shorthand grammar
- confidence: sure

## Decoration loss reporting misses inherited underlines
- where: packages/svg/src/cascade/own.ts:61 (ruled)
- scenario: A group declares text-decoration="underline" and its text child sets text-decoration-style:wavy. The child draws its inherited solid underline and omits the loss warning because the warning predicate sees only the child’s declarations and assumes there is no line.
- evidence: read
- severity: low
- fix: packages/svg/src/cascade/dropped.ts
- size: function
- cause: warning predicate consults declarations instead of resolved decoration
- confidence: sure

## Invalid inline root width discards a usable earlier width
- where: packages/svg/src/cascade/rootStyle.ts:15 (rootStyleOf)
- scenario: A root with no viewBox uses style="width:120px;width:bogus;height:60px". The width property lacks a declaration validator, so bogus replaces 120px and outerSide falls back to the default width of 300. The invalid declaration should leave the width at 120px.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/lengths.ts
- size: function
- cause: width validation happens after the winner has been selected
- confidence: sure

## A root viewport side retains an inline declaration rolled back by revert-layer
- where: packages/svg/src/cascade/rootStyle.ts:15 (rootStyleOf)
- scenario: Import a root with width="120" and style="width:240px;width:revert-layer". The root sizing reader ignores revert-layer and returns 240px, even though rollback should clear the earlier inline width and expose the 120-unit attribute.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rollback keywords are skipped as invalid declarations
- confidence: sure

## Files read

packages/svg/src/cascade/attributes.ts
packages/svg/src/cascade/cascade.ts
packages/svg/src/cascade/conditional.ts
packages/svg/src/cascade/dropped.ts
packages/svg/src/cascade/own.ts
packages/svg/src/cascade/rootStyle.ts
packages/svg/src/cascade/shorthands.ts
packages/svg/src/cascade/styleAt.ts
packages/svg/src/cascade/underlyingValue.ts
packages/svg/src/cascade/useInstances.ts
<!-- done: 11 findings, files read: 10 -->
