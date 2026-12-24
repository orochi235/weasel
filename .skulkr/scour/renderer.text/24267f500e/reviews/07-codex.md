## Canvas backing-store sizing and viewport sizing can disagree by one pixel
- where: packages/renderer/src/targetRect.ts:43 (sizeCanvas)
- scenario: An owned canvas with CSS width 90 at DPR 1.15 has a scaled width of 103.49999999999999. The backing store rounds down to 103, but deviceRectFor snaps the near-half edge to 103.5 and rounds up to 104. The renderer uses a viewport wider than its buffer, clipping the last device column.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: different rounding rules for the same device edge
- confidence: sure

## Editing the exported identity matrix changes the color of unrelated renderers
- where: packages/renderer/src/state/GroupState.ts:6 (IDENTITY_COLOR_MATRIX)
- scenario: A consumer takes the public Float32Array identity as a starting matrix and sets its red multiplier to zero before supplying it to one group. That write also changes the root matrix of every GroupState and the matrix used inside isolated groups, so unrelated content loses red. Supplying a color matrix for one group should affect that group alone.
- evidence: read
- severity: medium
- fix: packages/renderer/src/index.ts
- size: design
- cause: writable public value aliases engine defaults
- confidence: sure

## Outline glyphs can be culled while their ink is inside the viewport
- where: packages/renderer/src/textBounds.ts:35 (textBox)
- scenario: Use the custom parser supported by registerFontOutlines to load an outline-only display face whose swash on A extends 0.8 em left of the pen. Place the pen 0.65 em past the right viewport edge at font size 100. The visible swash enters by 15 px, but the left bound is only 0.5 em left of the pen, so culling drops the command. Retained surface bounds can also cut off the swash. Shaped clusters have the same gap when their painted path escapes the advance cell plus margins.
- evidence: read
- severity: low
- fix: packages/text/src/layout/paintRuns.ts
- size: design
- cause: atlas metrics and fixed advance margins stand in for outline ink bounds
- confidence: sure

## Text bounds can clip rules placed by the face's decoration metrics
- where: packages/renderer/src/textBounds.ts:50 (textBox)
- scenario: Register a decorative outline face with an underline offset of 1 em and thickness of 0.1 em through the custom parser's faceMetrics. Draw underlined text at size 100 in a retained group. The rule reaches 110 px below the baseline while the unrotated unstroked bound stops at 100 px for glyphs within the default margins. The retained surface cuts off the rule even though ordinary drawing stages the whole rectangle.
- evidence: read
- severity: low
- fix: packages/text/src/index.ts
- size: function
- cause: fixed em margins ignore actual rule extents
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
