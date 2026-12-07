## The side-by-side mode stories mix the selected theme with Weasel defaults
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:342 (ThemedSwatch)
- scenario: Select Win9x in Forge and open Color tokens. Forge applies Win9x to the trial root using the selected mode and density. Each swatch wrapper sets only its mode, so the generated generic Weasel mode rules supply local colors such as the surface, overriding inherited Win9x colors. The Icon gallery's BothModes story does the same on each panel. Each mode preview should show the selected theme resolved at that mode.
- evidence: read
- severity: medium
- fix: apps/forge/forge.frame.tsx, packages/ui/src/components/Icon/Icon.gallery.stories.tsx
- size: design
- cause: bare mode attributes do not apply the selected theme
- confidence: sure

## Foundations labels the live Win9x font samples as Oswald and Inter
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:69 (FONT_FAMILIES)
- scenario: Switch the Forge theme to Win9x and open Text. The sample takes its font from the themed token, which Win9x sets to an MS Sans Serif stack, while the descriptions still identify those live faces as Oswald and Inter. The descriptions should reflect the sampled theme or identify the Weasel defaults explicitly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed face descriptions beside theme-dependent samples
- confidence: sure

## A long history mounted in a hidden pane does not reveal its current row when shown
- where: packages/ui/src/components/HistoryList/HistoryList.tsx:52 (HistoryList)
- scenario: Mount the Long story's history data in a pane with display none, then show the pane without changing the entries or index. The initial reveal measures zero-size boxes and the effect does not run on show, so step 35 stays below the scrollbar's visible range.
- evidence: read
- severity: low
- fix:
- size: function
- cause: revealing is tied to data changes instead of visible geometry
- confidence: sure

## Editing the HistoryList story's current argument leaves the selection stale
- where: packages/ui/src/components/HistoryList/HistoryList.stories.tsx:25 (Default.render)
- scenario: Mount the story at current index 2, then update its current arg to 4 on the same mount. The local state keeps 2 and overrides the new arg, leaving the old row selected and the wrong redoable rows dimmed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: controlled argument is used only as a state initializer
- confidence: sure

## Icon proof stories render below the repository's required proof scale
- where: packages/ui/src/components/Icon/Icon.gallery.stories.tsx:76 (AtProofSize)
- scenario: Open the default proof sheet at browser zoom 100%. It renders the 20-unit icons at 160px, only 8× their authored size, though the story points to the drawing rules as its proofing procedure. The same undersized render is used for the core, editing, shape, paint-kind, and marked proof sheets.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Icon/Icon.gallery.stories.module.css
- size: line
- cause: proof size is below the documented minimum magnification
- confidence: sure

## Adding Icon fill tint also dims the glyph's original filled details
- where: packages/ui/src/components/Icon/Icon.tsx:74 (Icon)
- scenario: Register a glyph consisting of an outlined box with a solid center dot and a separate fill layer for the box. Render it with filled and fillOpacity={0}. The dot inherits the root's zero fill opacity and disappears along with the box tint. Only the optional tint should disappear.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Icon/layers.ts
- size: function
- cause: shade opacity is inherited by the base body
- confidence: sure

## Icon warnings retain every distinct invalid or missing value for the lifetime of the module
- where: packages/ui/src/components/Icon/iconFromData.ts:24 (iconFromData)
- scenario: Repeatedly load schema drafts with different invalid icon strings in development. Each rejected value leaves its full diagnostic string in the module-level Set after the draft is discarded. The same unbounded retention happens for syntactically valid missing names through warnMissing. A long-lived tool can accumulate these entries independently of the schemas it still holds.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Icon/placeholder.ts
- size: function
- cause: warning deduplication uses permanent unbounded sets
- confidence: sure

## Inline Markdown scans the remaining line for each unmatched shortcut opener
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:36 (kbdEnd)
- scenario: Paste a long line of repeated literal <kbd> openers with no closing tag into an inline Markdown field. Each opener searches to the end independently, so doubling the input roughly quadruples the searched text despite the scanner's stated single-walk behavior.
- evidence: read
- severity: low
- fix:
- size: function
- cause: failed shortcut closer lookups are not shared
- confidence: sure

## Nested strong and emphasis consume each other's asterisks
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:150 (InlineScan.walk)
- scenario: Render `**Use *this***`. The strong scan consumes the first two stars of the closing run, leaving the opening star for “this” literal inside strong and an extra star outside. “this” should be emphasized inside the strong span. With `*Use **this** now*`, the space before the inner opener makes it a non-closing star, but it still stops the outer scan, so the surrounding emphasis is lost.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: asterisk runs close or stop the current scan without matching nested delimiters
- confidence: sure

## A glob inside emphasized prose cuts the emphasis short
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:150 (InlineScan.walk)
- scenario: Render `*Check src/*.ts before release*`. The star in the glob follows a slash, so the scanner uses it to close the span. The result emphasizes only “Check src/”, removes the glob star, and leaves the last star visible. The whole phrase should be emphasized with the glob intact.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: closer detection checks only the preceding character for whitespace
- confidence: sure

## An asterisk in a link destination can end surrounding emphasis
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:45 (unitEnd)
- scenario: Render `*See [search](https://example.com/?q=foo*) for results*`. The emphasis scan reads into the link destination and closes at the star after “foo”, leaving the would-be link truncated inside emphasis. The link should remain clickable and the full phrase should stay emphasized.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: mark scanning skips code and shortcuts but reads links character by character
- confidence: sure

## Links with balanced square brackets in the label render as literal markup
- where: packages/ui/src/components/InlineMarkdown/inlineScan.ts:126 (InlineScan.link)
- scenario: Render `[Specs [PDF]](/spec.pdf)`. The scan stops at the bracket after “PDF” and rejects the candidate because the following character is another bracket. The result leaves the markup visible and gives the user no link to the PDF.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the label scanner stops at the first unescaped closing bracket
- confidence: sure

## Foundations color chips update after a Forge variable edit while their captions keep the old hex
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:324 (useThemeEdits)
- scenario: In the Color tokens story, change --wzl-accent in Forge's CSS Variables panel. Forge writes the override into a style element's stylesheet, which repaints the chip without changing any of the observed attributes. The caption retains the previous value until an unrelated matching attribute changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: invalidation watches only attribute mutations
- confidence: sure

## The Foundations color table promises complete coverage but omits standard tokens
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:355 (ColorsView)
- scenario: Open Color tokens to compare --wzl-line, --wzl-line-subtle, or --wzl-line-strong between modes. These semantic colors have a separate Lines story, but are missing from this table, which says that it compares every semantic and primitive color token side by side.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed sample list is described as the full token inventory
- confidence: sure

## Foundations hex captions can discard the opacity visible in their color chips
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:345 (ThemedSwatch)
- scenario: Set a swatched accent token to rgba(255, 0, 0, 0.5) before opening Color tokens. The chip draws translucent red, but its caption says #ff0000. The caption should preserve the alpha of the displayed token so copying the value reproduces the swatch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: display values use a converter designed for opaque native color inputs
- confidence: sure

## Files read

packages/ui/src/components/Foundations/Foundations.stories.tsx
packages/ui/src/components/FpsMeter/FpsMeter.module.css
packages/ui/src/components/FpsMeter/FpsMeter.stories.tsx
packages/ui/src/components/FpsMeter/FpsMeter.tsx
packages/ui/src/components/FpsMeter/fpsAverage.ts
packages/ui/src/components/FpsMeter/index.ts
packages/ui/src/components/HistoryList/HistoryList.module.css
packages/ui/src/components/HistoryList/HistoryList.stories.tsx
packages/ui/src/components/HistoryList/HistoryList.tsx
packages/ui/src/components/HistoryList/index.ts
packages/ui/src/components/Icon/Icon.gallery.stories.module.css
packages/ui/src/components/Icon/Icon.gallery.stories.tsx
packages/ui/src/components/Icon/Icon.tsx
packages/ui/src/components/Icon/actionIcon.ts
packages/ui/src/components/Icon/iconFromData.ts
packages/ui/src/components/Icon/index.ts
packages/ui/src/components/Icon/layers.ts
packages/ui/src/components/Icon/placeholder.ts
packages/ui/src/components/Icon/resolveIcon.tsx
packages/ui/src/components/InlineMarkdown/InlineMarkdown.stories.tsx
packages/ui/src/components/InlineMarkdown/InlineMarkdown.tsx
packages/ui/src/components/InlineMarkdown/index.ts
packages/ui/src/components/InlineMarkdown/inlineScan.ts

<!-- done: 15 findings, files read: 23 -->
