## Editing an authored path in place leaves the paint geometry stale
- where: packages/cursor/src/paint.ts:65 (cursorPaintOps)
- scenario: A glyph author holds a mutable path record such as `{ role: 'stroke' as const, width: 2, d: 'M 4 4 L 8 8' }`. Preview it with `bakeCursor`, change the record's `d` to `'M 4 4 L 16 16'`, and bake again. Both calls typecheck. The baker validates the new string, but its paint ops still draw the old segment because they reuse the same path object.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: path normalization cached by object identity alone
- confidence: sure

## The default cursor options types reject marks for glyphs that support them
- where: packages/cursor/src/registry.ts:18 (CursorGlyphOptions)
- scenario: A consumer extracts the working `cursorFor('pen', { mark: 'add', fallback: 'crosshair' })` call's options into a variable declared as the exported `CursorForOptions`. The declaration fails because the default name parameter includes unslotted glyphs, so the non-distributive check reduces `mark` to `undefined`. The options should be expressible with the exported default type while the call still checks the mark against its glyph name.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: the default options type applies the all-names slot check
- confidence: sure

## Placing a nearly closed circular mark can erase the whole arc
- where: packages/cursor/src/mark.ts:29 (placeCursorPath)
- scenario: Use a box-10 custom mark with the stroked path `M 5 2 A 3 3 0 1 1 5.005 2` to draw a nearly complete circle. Place it in a size-6 slot centered at (18, 18). The start and end round to the same point (18, 16.2), so the draw pass drops the arc entirely. The subpixel endpoint rounding erases a circle about 3.6 glyph units across.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: independent endpoint rounding collapses a large arc
- confidence: sure

## Reusing an edited painted cursor can leave the canvas showing its previous size
- where: packages/cursor/src/paintedCursorState.ts:115 (createPaintedCursorState)
- scenario: A host uses the documented painted state and subscribes its redraw callback. It sets a mutable brush cursor record with `kind: 'painted' as const`, `glyph: 'brush' as const`, `angle: 0`, and `worldRadius: 10` as the base. With the pointer resting on the canvas, it changes the record's radius to 20 and calls `setBase` again. The store already aliases the edited record and emits no change, so the displayed brush stays at the old radius until another event redraws it. The same sequence works through `setOverride`.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: the store retains caller-owned records for change detection
- confidence: sure

## Files read

packages/cursor/src/glyphs.ts
packages/cursor/src/index.ts
packages/cursor/src/mark.ts
packages/cursor/src/paint.ts
packages/cursor/src/paintedCursorState.ts
packages/cursor/src/path.ts
packages/cursor/src/pbt.fixture.ts
packages/cursor/src/registry.ts
packages/cursor/src/resolve.ts
packages/cursor/src/types.ts

<!-- done: 4 findings, files read: 10 -->
