## Visibility-hidden line breaks survive HTML paste
- where: packages/text-dom/src/pasteRuns.ts:179 (htmlToRuns)
- scenario: Pasting `a<span style="visibility:hidden">x<br></span>b` produces `a\nb`. The hidden text is skipped, but the BR bypasses the visibility check and inserts a break into the pasted text. The visible-text extraction should also omit an explicitly hidden BR, including when it inherits that visibility.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/pasteRuns.ts
- size: line
- cause: BR handled before resolving visibility
- confidence: sure

## HTML paste ignores inline display overrides when inserting block boundaries
- where: packages/text-dom/src/pasteRuns.ts:185 (htmlToRuns)
- scenario: Pasting `a<span style="display:block">b</span>c` produces `abc` instead of three lines. Pasting `a<div style="display:inline">b</div>c` does the reverse and inserts two breaks into a single visible line.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/pasteRuns.ts
- size: function
- cause: block classification uses tag names alone
- confidence: sure

## Hidden table cells contribute spurious paste tabs
- where: packages/text-dom/src/pasteRuns.ts:151 (htmlToRuns)
- scenario: Pasting a row with `<td hidden>x</td><td>y</td>` produces `\ty`. The hidden cell was skipped as undisplayed, so the first visible cell should start the row without a tab.
- evidence: read
- severity: low
- fix: packages/text-dom/src/pasteRuns.ts
- size: function
- cause: raw sibling used to detect first laid-out cell
- confidence: sure

## Preserve-spaces paste keeps tabs that CSS converts to spaces
- where: packages/text-dom/src/pasteRuns.ts:164 (htmlToRuns)
- scenario: Pasting `<span style="white-space-collapse:preserve-spaces">a	b</span>` keeps the literal tab, so the destination may jump to a tab stop. CSS preserve-spaces converts each tab and segment break to a space, so the pasted text should be `a b`.
- evidence: read
- severity: low
- fix: packages/text-dom/src/pasteRuns.ts
- size: line
- cause: only line feeds translated in preserve-spaces mode
- confidence: sure

## Large rich pastes can exceed the splice argument limit
- where: packages/text-dom/src/runSplice.ts:21 (replaceRunRange)
- scenario: Paste a large rich-text or generated HTML export containing hundreds of thousands of alternating emphasized and plain runs. The paste event is canceled, then the spread into `out.push` supplies one function argument per incoming run and can throw a RangeError before anything is inserted.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/runSplice.ts
- size: line
- cause: unbounded argument spread over clipboard data
- confidence: sure

## Bold toggle cannot clear uniformly bold text with different weights
- where: packages/text-dom/src/selectionStyling.ts:37 (patchForToggle)
- scenario: Select adjacent runs at weights 700 and 900. Both are bold according to the text package, but the range's numeric weight is MIXED, so the toggle writes bold on and replaces the weights with the bold preset. A second press is needed to clear bold.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/selectionStyling.ts
- size: function
- cause: toggle tests uniform numeric weight instead of uniform boldness
- confidence: sure

## Styling commands can carry an armed patch to a newly moved caret
- where: packages/text-dom/src/selectionStyling.ts:132 (useSelectionStyling)
- scenario: Arm bold, move the DOM caret to another plain offset, and immediately apply italic in the same task before selectionchange publishes the move. The command reads the new offset from the DOM but merges the previous offset's pending patch into it, so the next typed character gets bold and italic. In the same sequence, a bold toggle can also use the old caret's armed bold to make the wrong toggle decision.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/selectionStyling.ts, packages/text-dom/src/useTextEdit.ts
- size: function
- cause: pending patch read without matching its caret offset
- confidence: sure

## HTML paste drops oblique emphasis
- where: packages/text-dom/src/runStyle.ts:186 (styleStateFromElement)
- scenario: Paste `<span style="font-style:oblique">slanted</span>` into a regular run. The text becomes upright because the decoder only sets the slant flag for the exact keyword `italic`. The available italic flag can preserve the source's visible emphasis.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/runStyle.ts
- size: line
- cause: oblique font-style omitted from emphasis decoding
- confidence: sure

## Relative CSS weights leave pasted emphasis at the inherited weight
- where: packages/text-dom/src/runStyle.ts:177 (styleStateFromElement)
- scenario: Paste `<span style="font-weight:lighter">light</span>` inside a bold HTML ancestor. The source span reduces weight 700 to 400, but `Number('lighter')` is NaN and the bold state survives, so the pasted text stays bold. A standalone `font-weight:bolder` span likewise stays regular.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/runStyle.ts
- size: function
- cause: relative weight keywords sent through numeric parsing
- confidence: sure

## Nested baseline alignment loses an ancestor's superscript
- where: packages/text-dom/src/runStyle.ts:216 (styleStateFromElement)
- scenario: Paste `<sup>a<span style="vertical-align:baseline">b</span></sup>`. The inner span is baseline-aligned inside the superscript, so both characters draw raised. The inner span clears the tracked script and pastes `b` at the normal baseline.
- evidence: read
- severity: low
- fix: packages/text-dom/src/runStyle.ts
- size: function
- cause: local baseline alignment clears ancestor displacement
- confidence: sure

## The property-test model treats reordered paint keys as different styles
- where: packages/text-dom/src/pbt.fixture.ts:108 (keyOf)
- scenario: Give the model two adjacent runs with identical solid fills, one with the paint keys in `kind, color` order and the other in `color, kind` order. The production run algebra coalesces them through structural equality, but `fromUnits` keeps them apart because the model sorts only top-level style entries. Tests using reordered fill data can therefore reject a correct merge.
- evidence: read
- severity: low
- fix: packages/text-dom/src/pbt.fixture.ts
- size: function
- cause: order-sensitive serialization of nested style values
- confidence: sure

## HTML paste strips the default italics from citations
- where: packages/text-dom/src/runStyle.ts:164 (styleStateFromElement)
- scenario: Paste HTML containing `<cite>Book title</cite>` without inline styles, as can occur in copied article markup. The browser's default renders the citation in italics, but only I and EM establish italic state and the title pastes upright. VAR and DFN likewise lose their default italics.
- evidence: read
- severity: low
- fix: packages/text-dom/src/runStyle.ts
- size: line
- cause: incomplete mapping of semantic tags to italic emphasis
- confidence: sure

## An empty nested table breaks the outer row's tab separation
- where: packages/text-dom/src/pasteRuns.ts:150 (htmlToRuns)
- scenario: Paste `<table><tr><td>A<table><tr><td></td></tr></table></td><td>B</td></tr></table>`. The inner row resets `rowWritten` after the outer cell wrote A. Opening the outer second cell then leaves the pending block break in place, producing `A\n\tB` instead of `A\tB`.
- evidence: read
- severity: low
- fix: packages/text-dom/src/pasteRuns.ts
- size: function
- cause: nested rows share one row-written flag
- confidence: sure

## Files read

packages/text-dom/src/pasteRuns.ts
packages/text-dom/src/pbt.fixture.ts
packages/text-dom/src/publishedRange.ts
packages/text-dom/src/runSplice.ts
packages/text-dom/src/runStyle.ts
packages/text-dom/src/selectionStyling.ts

<!-- done: 13 findings, files read: 6 -->
