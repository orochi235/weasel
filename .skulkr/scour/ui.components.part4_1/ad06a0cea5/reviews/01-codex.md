## Type scale readouts go stale when a viewport-relative override resizes
- where: packages/ui/src/components/Foundations/themeEdits.story.ts:10 (useThemeEdits)
- scenario: In Forge's Foundations → Text story, override `--wzl-font-size-md` to `2vw`, then resize the preview. The sample recomputes its font size, but the pixel label keeps the old value until a watched DOM mutation happens. The label should track the sample as the preview resizes.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Foundations/themeEdits.story.ts
- size: function
- cause: DOM mutation tracking misses viewport changes
- confidence: sure

## The inline-code size is previewed with the body font
- where: packages/ui/src/components/Foundations/sizeScale.story.tsx:20 (SizeRow)
- scenario: Open Foundations → Text with different body and code font families. The `code` row is included by the manifest prefix filter but renders in the body face. Its size token is tuned for `--wzl-font-code`, which the actual Code component uses, so the gallery misrepresents the glyphs and text metrics the token produces in use.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Foundations/sizeScale.story.tsx
- size: line
- cause: uniform font family for a code-specific size token
- confidence: sure

## ModeScope resets inherited tint and palette overrides
- where: packages/ui/src/components/Foundations/modeScope.story.tsx:16 (ModeScope)
- scenario: A theme provider sets a custom tint list and palette, and a light-mode preview uses ModeScope around a child that reads `useTints()` or resolves a named color via `useColorHex()`. The preview silently switches to the theme's default tint list and an empty palette, changing tint colors and making names supplied by the outer palette unavailable. Changing the preview mode should preserve those overrides.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Foundations/modeScope.story.tsx
- size: line
- cause: nested provider omits the outer context's tints and palette
- confidence: sure

## Files read

packages/ui/src/components/Foundations/modeScope.story.tsx
packages/ui/src/components/Foundations/section.story.tsx
packages/ui/src/components/Foundations/sizeScale.story.tsx
packages/ui/src/components/Foundations/themeEdits.story.ts

<!-- done: 3 findings, files read: 4 -->
