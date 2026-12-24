## Standalone canvas sizing and its viewport can disagree by one pixel
- where: packages/renderer/src/targetRect.ts:43 (sizeCanvas)
- scenario: A standalone renderer receives a 50 CSS pixel width and a DPR of 1.15. The product is 57.49999999999999, so the backing store is 57 pixels wide while deviceRectFor snaps the near tie to 57.5 and reports 58. The viewport consequently extends past the backing store, clipping its last column. Both paths should produce the same width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: different rounding rules for the same edge
- confidence: sure

## Resolved stroke commands retain types for fields whose values were replaced
- where: packages/renderer/src/strokeLengths.ts:38 (resolveStrokeLengths)
- scenario: Pass a path command checked with `satisfies StrokeCommand` whose width is `{ px: 2 }`. Type inference preserves the object's width type in `C`, so reading `result.cmd.stroke.width.px` typechecks as a number. The resolver has replaced width with a number, so that read returns undefined. Pixel-sized marker objects have the same problem for their size field.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: generic return type preserves rewritten field types
- confidence: sure

## Text bounds can omit shaped ink outside the advance-cell margins
- where: packages/renderer/src/textBounds.ts:36 (textBox)
- scenario: Register a shaper for an outline face that returns a swash with a 0.5 em advance and a contour extending 1.5 em right of its pen, and draw that glyph at heading size. If the layout has no atlas glyph record, the bound ends at 1 em to the right of the pen, but the outline draw uses the shaped path and paints to 1.5 em. A retained group can crop that ink at its surface edge, and viewport culling can discard the text with only the swash visible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: outline extent approximated from the advance and atlas record
- confidence: sure

## Texture lookup ignores owner-provided entries after revive or touch
- where: packages/renderer/src/textures/registerTexture.ts:100 (getTexture)
- scenario: An owner is migrating an id from a registry entry to a weak entry. Its touched callback removes the registry entry and makes entry return the replacement. The current lookup returns null and skips the draw, although the next lookup finds the replacement. The lookup promises to read the entry after the callback and consult the owner's entry first.
- evidence: read
- severity: low
- fix:
- size: function
- cause: post-callback lookup bypasses owner entry
- confidence: sure

## Files read

packages/renderer/src/retain/tileCull.ts
packages/renderer/src/spriteSheet.ts
packages/renderer/src/state/GroupState.ts
packages/renderer/src/state/colorMatrix.ts
packages/renderer/src/strokeLengths.ts
packages/renderer/src/targetRect.ts
packages/renderer/src/test-seams.ts
packages/renderer/src/textBounds.ts
packages/renderer/src/textCommand.ts
packages/renderer/src/textLayout.ts
packages/renderer/src/textPaints.ts
packages/renderer/src/textures/registerTexture.ts
packages/renderer/src/warmPrograms.ts
packages/renderer/src/warnOnce.ts

<!-- done: 4 findings, files read: 14 -->
