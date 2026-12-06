## Paste uses tag names even when inline CSS changes the element's display
- where: packages/text-dom/src/pasteRuns.ts:185 (htmlToRuns)
- scenario: Paste `a<span style="display:block">b</span>c` and get `abc` instead of three lines. Paste `a<div style="display:inline">b</div>c` and get three lines instead of `abc`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tag-only block classification
- confidence: sure

## Hidden table cells introduce extra tabs in pasted text
- where: packages/text-dom/src/pasteRuns.ts:151 (htmlToRuns)
- scenario: Paste a row containing `<td hidden>x</td><td>b</td>` and the visible first cell gets a leading tab. If an earlier row wrote text, the stale row state also replaces the row break with that tab. The hidden predecessor was skipped by the walker but still counts in the raw sibling check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw sibling check counts undisplayed cells
- confidence: sure

## Preserved-spaces paste leaves source tabs as tab stops
- where: packages/text-dom/src/pasteRuns.ts:164 (htmlToRuns)
- scenario: Paste `<span style="white-space-collapse:preserve-spaces">a&#9;b</span>` and get a tab between the letters. The CSS mode converts tabs as well as segment breaks to spaces, so the text should contain one space.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete whitespace conversion
- confidence: sure

## Large rich pastes can exceed the JavaScript argument limit
- where: packages/text-dom/src/runSplice.ts:21 (replaceRunRange)
- scenario: Paste a large HTML export with hundreds of thousands of alternating plain and bold runs. The runs survive adjacent-run merging, then the spread passes one argument per run to `push`, which throws once the engine's argument limit is reached. The text should splice in successfully.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded argument spread
- confidence: sure

## A styling command can carry pending formatting to a different caret
- where: packages/text-dom/src/selectionStyling.ts:132 (useSelectionStyling)
- scenario: Arm bold at offset 1, move the DOM caret to offset 2 with the Selection API, then apply italic synchronously. The command reads offset 2 from the DOM but merges the pending bold from offset 1, and re-arms both at offset 2 before the queued selectionchange can discard the old patch. The next character should be only italic. Toggle decisions also read pending style without checking the caret.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/useTextEdit.ts
- size: function
- cause: unguarded pending-style read
- confidence: sure

## Bold toggle leaves a selection of uniformly bold text bold
- where: packages/text-dom/src/selectionStyling.ts:167 (useSelectionStyling)
- scenario: Select two runs with explicit weights 600 and 700 and toggle Bold. Both render bold, but aggregation makes fontWeight MIXED and the toggle sets bold on, turning the selection into weight 700. Toggling uniformly bold text should make it regular.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: weight agreement used as a proxy for bold agreement
- confidence: sure

## Partial removal of an inherited decoration can remove it from the entire node on commit
- where: packages/text-dom/src/selectionStyling.ts:93 (useSelectionStyling)
- scenario: Use the hook with setStyle and setText, with no setRuns or onChange. Select one word in an underlined node and toggle underline off. The overlay clears the node flag and adds underline runs outside the selection, but commit writes only the cleared node flag and plain text. Unselected words also lose their underline. The partial rewrite needs a destination for both writes.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/useTextEdit.ts, packages/text-dom/src/textEditTypes.ts
- size: function
- cause: rewrite capability checks only the node-style sink
- confidence: sure

## Run splicing duplicates text for an inverted selection
- where: packages/text-dom/src/runSplice.ts:27 (replaceRunRange)
- scenario: A consumer passes DOM anchor and focus offsets in that order for a backwards selection, calling replaceRunRange on `abcd` with start 3, end 1 and insert `X`. It returns `abcXbcd`. An inverted half-open range should be treated as empty under the text range convention, with no duplicated source text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overlapping prefix and suffix cuts
- confidence: sure

## Pasted oblique text loses its slant
- where: packages/text-dom/src/runStyle.ts:186 (styleStateFromElement)
- scenario: Paste `<span style="font-style:oblique">word</span>` into upright text. It becomes upright because only the exact keyword italic sets the run's slant flag. The run model's italic flag is the available representation for the pasted slanted emphasis.
- evidence: read
- severity: low
- fix:
- size: line
- cause: slant keyword omitted
- confidence: sure

## Pasted relative font weights can lose or gain bold emphasis
- where: packages/text-dom/src/runStyle.ts:175 (styleStateFromElement)
- scenario: Paste `<span style="font-weight:bolder">word</span>` from regular text, or `<b><span style="font-weight:lighter">word</span></b>`. The first reads plain and the second bold. CSS relative weights make the first bold and reduce the second from 700 to regular.
- evidence: read
- severity: low
- fix:
- size: function
- cause: relative keywords fall through numeric parsing
- confidence: sure

## Absolute run sizes suppress explicit baseline shifts in the overlay
- where: packages/text-dom/src/runStyle.ts:44 (writeRise)
- scenario: Edit a run with fontSize 24 and baselineShift 0.25 inside a node at fontSize 16. The canvas raises it by 4 world units. The overlay emits no vertical-align because the run has an absolute size, leaving the glyphs at the baseline. An explicit zero also fails to cancel the fallback browser rise if the run carries a script.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domRuns.ts
- size: function
- cause: no CSS conversion for absolute-sized runs
- confidence: sure

## Pasted overlay CRLFs can acquire a zero-width character
- where: packages/text-dom/src/pasteRuns.ts:162 (htmlToRuns)
- scenario: Paste the overlay markup for `a\r\nb` with preserved whitespace. The overlay represents the CR as `<span data-break="d">&#8203;</span>` followed by the LF. The paste walker copies that stand-in literally, producing `a\u200b\nb` rather than the normalized `a\nb`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overlay break stand-in read as source text
- confidence: sure

## Nested relative font sizes read back at the ancestor's absolute size
- where: packages/text-dom/src/runStyle.ts:208 (styleStateFromElement)
- scenario: Read `<span style="font-size:24px"><span style="font-size:150%">word</span></span>` with domToRuns. The result carries fontSize 24 and fontScale 1.5. The run renderer ignores the scale when an absolute size is present, so a 36px word becomes 24px after the DOM round trip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: relative child size leaves inherited absolute override intact
- confidence: sure

## Subscript inside a superscript node is scaled and shifted twice in the editor
- where: packages/text-dom/src/runStyle.ts:41 (writeRise)
- scenario: In a node whose script is super, select a word and toggle subscript. The canvas resolves the word's script to sub in place of the inherited super. The editor applies the subscript size and offset on a span inside an overlay that is already shrunk and raised for super, so the word is too small and starts from the wrong baseline.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domRuns.ts, packages/text-dom/src/overlayPlace.ts
- size: design
- cause: run script composes with the inherited preset instead of replacing it
- confidence: sure

## Paste exposes text inside closed disclosure elements
- where: packages/text-dom/src/pasteRuns.ts:191 (htmlToRuns)
- scenario: Paste HTML containing `<details><summary>Heading</summary><p>Collapsed body</p></details>`. The walker emits both lines even though the closed disclosure only displays the heading.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional traversal of closed details
- confidence: sure

## An inline baseline declaration erases the enclosing superscript on paste
- where: packages/text-dom/src/runStyle.ts:216 (styleStateFromElement)
- scenario: Paste `x<sup><span style="vertical-align:baseline">2</span></sup>`. The inner span aligns to the baseline of the already-raised superscript, so the 2 should remain superscript. Clearing the flattened script state makes it regular text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: local alignment treated as undoing ancestor alignment
- confidence: sure

## Files read

packages/text-dom/src/pasteRuns.ts
packages/text-dom/src/pbt.fixture.ts
packages/text-dom/src/publishedRange.ts
packages/text-dom/src/runSplice.ts
packages/text-dom/src/runStyle.ts
packages/text-dom/src/selectionStyling.ts

<!-- done: 16 findings, files read: 6 -->
