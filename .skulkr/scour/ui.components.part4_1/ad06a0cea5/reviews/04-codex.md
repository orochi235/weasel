## Size scale presents the contextual inline-code size as a scale step
- where: packages/ui/src/components/Foundations/sizeScale.story.tsx:9 (SIZE_TOKENS)
- scenario: Open Foundations → Text in the default theme. The prefix filter includes `--wzl-font-size-code` after the six ranked sizes. This token is an em-based formula for inline code, and the story applies it to a body-font span against the surrounding font size. Its pixel label describes that incidental parent context instead of a ranked theme size. The scale should show the six ranked tokens.
- evidence: read
- severity: low
- fix:
- size: line
- cause: prefix also matches the inline-code token
- confidence: sure

## Size labels go stale when a live size override depends on viewport width
- where: packages/ui/src/components/Foundations/sizeScale.story.tsx:14 (SizeRow)
- scenario: In Forge's Foundations → Text story, override `--wzl-font-size-md` with `5vw` and resize the window or story frame. The span changes font size immediately, but its pixel label keeps the value measured before the resize until a watched DOM mutation happens. A viewport change alone does not invalidate the measurement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: computed size invalidated only by DOM mutations
- confidence: sure

## Dragging the sample-size slider triggers unrelated theme measurements
- where: packages/ui/src/components/Foundations/themeEdits.story.ts:9 (useThemeEdits)
- scenario: Open Foundations → All and drag the sample-size slider. InlineRange writes its fill percentage to its own inline style as the thumb moves. The document-wide observer counts each delivered style change as a theme edit, so ColorsView remeasures every swatch and SizeScale remeasures each row during the drag. The slider changes only the family specimens' sample size, so those theme measurements should stay cached.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unfiltered document-wide style mutations invalidate theme values
- confidence: sure

## Files read

packages/ui/src/components/Foundations/modeScope.story.tsx
packages/ui/src/components/Foundations/section.story.tsx
packages/ui/src/components/Foundations/sizeScale.story.tsx
packages/ui/src/components/Foundations/themeEdits.story.ts

<!-- done: 3 findings, files read: 4 -->
