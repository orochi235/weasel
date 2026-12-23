## Small baked brush rings lose part of their outline
- where: packages/cursor/src/bake.ts:124 (bakeCursor)
- scenario: brushRing(5) bakes an SVG 12 CSS px wide. The brush centerline reaches 1.05 px from each side, but its unscaled chrome-weight halo extends 2.1 px on either side of that line. The viewBox clips the halo and even clips the ink at smaller radii such as brushRing(2). A painted ring at the same size keeps the full outline.
- evidence: read
- severity: medium
- size: design
- cause: fixed pixel stroke grows beyond the fixed SVG bounds
- confidence: sure

## Malformed image-set fallback invalidates the entire baked cursor declaration
- where: packages/cursor/src/bake.ts:46 (bakeFallback)
- scenario: cursorFor('pen', { fallback: 'image-set(), crosshair' }) accepts the empty image-set as an image entry and returns a declaration with it. CSS rejects the entire declaration, including the usable baked pen URL. The fallback validator is documented to throw for an invalid cursor value.
- evidence: read
- severity: low
- size: function
- cause: image-set contents are matched for delimiters only
- confidence: sure

## Valid nested image-set fallbacks are rejected
- where: packages/cursor/src/bake.ts:46 (bakeFallback)
- scenario: A caller supplies 'image-set(linear-gradient(white, rgb(0, 0, 0)) 1x, url(cursor.png) 2x), pointer' as its fallback. The CSS image-set grammar permits image functions with nested color functions, but the validator only recognizes a single level of parentheses inside image-set and throws before baking.
- evidence: read
- severity: low
- size: function
- cause: fixed-depth image-set matcher
- confidence: sure

## The sink strips inline cursor priority when it restores the element
- where: packages/cursor/src/cursorSink.ts:67 (giveBack)
- scenario: Give the sink a real element with inline 'cursor: help !important' and a stylesheet rule setting 'cursor: crosshair !important'. Apply a temporary 'grab' override and clear it. Assigning through style.cursor discards the original priority, and restoring the string 'help' leaves the stylesheet's crosshair visible. Clearing the override should restore the original inline help declaration with its priority.
- evidence: read
- severity: medium
- size: design
- cause: ownership snapshot stores the value without its CSS priority
- confidence: sure

## Taking base ownership erases the prior painted override
- where: packages/cursor/src/cursorSink.ts:91 (writePainted)
- scenario: An existing painted ring is installed directly on the state. A sink with no base applies a temporary override and records the ring as its prior value. The active tool then calls setBase, releases it while the temporary override is still active, and finally clears the override. The sink restores null because the intervening base write erased the saved ring, whereas the still-active temporary override should restore the slot it displaced when cleared.
- evidence: read
- severity: low
- size: function
- cause: painted override snapshot depends on current base ownership
- confidence: sure

## An existing overlay can cover the halo of a newly added mark
- where: packages/cursor/src/mark.ts:64 (markedGlyph)
- scenario: Supply a custom glyph with an existing over path and put a mark inside that path's filled area. markedGlyph appends the mark's paths to over, but cursorPaintOps draws both sets of halos before either fill. The existing overlay fill paints over the mark's halo, leaving the mark without the separating outline promised by markedGlyph.
- evidence: read
- severity: low
- fix: packages/cursor/src/types.ts, packages/cursor/src/paint.ts
- size: design
- cause: existing overlay and new mark are flattened into one halo pass
- confidence: sure

## Named cursor options allow marks on glyphs that cannot carry them
- where: packages/cursor/src/resolve.ts:19 (CursorGlyphSpec)
- scenario: A tool declaration with { glyph: 'pencil', mark: 'add' } typechecks as CursorSpec but throws when the tool's cursor resolves. The same unsupported pair typechecks when passed to cursorFor or cursorGlyph. The built-in registry knows which glyphs have slots, so these pairings can be refused when the tool is declared.
- evidence: read
- severity: low
- fix: packages/cursor/src/registry.ts, packages/cursor/src/glyphs.ts, packages/cursor/src/pbt.fixture.ts
- size: design
- cause: independent glyph and mark types discard slot capability
- confidence: sure

## Files read
packages/cursor/src/bake.ts
packages/cursor/src/brushRing.ts
packages/cursor/src/cursorSink.ts
packages/cursor/src/glyphs.ts
packages/cursor/src/index.ts
packages/cursor/src/mark.ts
packages/cursor/src/paint.ts
packages/cursor/src/paintedCursorState.ts
packages/cursor/src/pbt.fixture.ts
packages/cursor/src/registry.ts
packages/cursor/src/resolve.ts
packages/cursor/src/types.ts
<!-- done: 7 findings, files read: 12 -->
