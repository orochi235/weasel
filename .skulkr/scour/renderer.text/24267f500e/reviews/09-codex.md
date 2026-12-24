## The canvas buffer can be one pixel smaller than its viewport
- where: packages/renderer/src/targetRect.ts:40 (sizeCanvas)
- scenario: A standalone renderer at CSS width 110 and DPR 1.15 allocates 126 columns because the product is 126.49999999999999. Its device rect snaps that same product to the half-pixel tie and requests a viewport 127 columns wide. The rightmost viewport column has no backing pixel.
- evidence: read
- severity: medium
- fix: packages/renderer/src/targetRect.ts
- size: line
- cause: different rounding policies for buffer allocation and viewport sizing
- confidence: sure

## Resolving a screen-sized stroke preserves the input's object width type
- where: packages/renderer/src/strokeLengths.ts:39 (resolveStrokeLengths)
- scenario: Pass an inferred path command whose stroke width is { px: 4 }. The returned cmd.stroke.width.px typechecks as a number, but at scale 2 the returned width is the number 2 and reading its px property yields undefined. The result type should describe the resolved numeric width, including when the input type was narrower than StrokeCommand.
- evidence: read
- severity: medium
- fix: packages/renderer/src/strokeLengths.ts
- size: design
- cause: generic input command type reused after changing its stroke field types
- confidence: sure

## Moving an ordinary text command in place can leave it culled at its old position
- where: packages/renderer/src/textBounds.ts:157 (settledTextBox)
- scenario: Cull a stroke-free text command spelling “Hello” at x = -500 against a viewport starting at x = 0, then set its mutable x to -12 to slide it in from the left. The anchor is still outside the cull slack, so the culler consults the cached box. That box still includes x = -500 and the visible letters are dropped. This uses a standalone command, outside the documented immutable retained group and text layer contracts.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textBounds.ts
- size: function
- cause: cached box includes mutable position and layout fields absent from the cache key
- confidence: sure

## Outline swashes can extend beyond the text box and be clipped
- where: packages/renderer/src/textBounds.ts:35 (textBox)
- scenario: Register an outline face whose decorative capital has an advance of 0.6 em and a right swash reaching 1.6 em, then draw that capital at 80 px in a retained group. For an outline-only glyph the advance and fixed half-em side margin place the right edge at 88 px from its pen, but the tessellated swash reaches 128 px. The retained surface can cut off visible ink, and a cull rectangle over the swash alone can drop the command.
- evidence: read
- severity: low
- fix: packages/renderer/src/textBounds.ts
- size: function
- cause: fixed advance padding substituted for actual outline extent
- confidence: sure

## A text command built before its face loads keeps synthesized small caps
- where: packages/renderer/src/textCommand.ts:50 (textCommandFromRuns)
- scenario: Create a reusable draw command with “Title” and fontVariantCaps set to small-caps while its registered face is still loading. The initial run resolution synthesizes caps by uppercasing and shrinking the lowercase letters. When a face with native small caps and a shaping engine capable of using them becomes available, reusing the command relays out those already uppercased runs with no small-caps feature. A command constructed from the same input after the load instead requests native small caps. The same one-time run resolution affects textCommandFromPose.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textCommand.ts, packages/renderer/src/textLayout.ts
- size: design
- cause: face-dependent run resolution happens only during command construction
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

<!-- done: 5 findings, files read: 14 -->
