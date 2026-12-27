## A blank paragraph at the start of a later table cell disappears
- where: packages/text-dom/src/pasteWriter.ts:128 (openCell)
- scenario: Paste <table><tr><td>a</td><td><p><br></p><p>b</p></td></tr></table>. Opening the second cell sets onLine from the first cell's output, so the <br> in the empty paragraph is held as a break after text. The paragraph boundary discards it, yielding "a\tb". The blank paragraph should contribute a line, just as it does at the start of the first cell.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a later cell starts with the preceding cell's text state
- confidence: sure

## An intervening invisible block splits visible inline text on paste
- where: packages/text-dom/src/pasteRuns.ts:82 (visitElement)
- scenario: Paste a<span style="display:block;visibility:hidden">x</span>b. The invisible element emits no text, but its two boundaries still turn the result into "a\nb". The visibility check used for the text and BR paths should also prevent this invisible element from contributing structural breaks, while allowing explicitly visible descendants through.
- evidence: read
- severity: low
- fix:
- size: function
- cause: block boundaries ignore visibility
- confidence: likely

## HTML clipboard fragments ignore styles declared on the document root
- where: packages/text-dom/src/pasteRuns.ts:31 (htmlToRuns)
- scenario: Paste a full HTML document from an application with <html style="font-style:italic"><body>one</body></html>. The walk seeds the body with empty style, so "one" loses its inherited italic. Root white-space and visibility declarations are similarly skipped.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inheritance starts at the body
- confidence: sure

## Sized runs use the wrong units for baseline shifts outside an edit overlay
- where: packages/text-dom/src/runSizeCss.ts:35 (writeRise)
- scenario: Render [{text:'x',fontSize:10,baselineShift:0.5}] with runsToDom into a 20px parent. Without the overlay's node-size property, 1em in the span's vertical-align resolves to the span's own 10px, so it rises by 5px instead of half the parent's 20px. The same run rises by 10px when the edit overlay sets the property.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domRuns.ts
- size: function
- cause: the size fallback is resolved on the explicitly sized span
- confidence: sure

## Bold and strong tags turn very light inherited text bold on paste
- where: packages/text-dom/src/runStyle.ts:154 (readTag)
- scenario: Paste <span style="font-weight:200"><strong>word</strong></span>. The browser's default bolder resolves to 400 at inherited weight 200. The tag reader unconditionally sets bold and removes the inherited weight, so the pasted word turns bold. The explicit CSS bolder path already knows how to compute 400 here.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tag defaults bypass relative-weight resolution
- confidence: sure

## An emphasis tag with explicit inherited font style or weight retains its tag default
- where: packages/text-dom/src/runStyle.ts:293 (styleStateFromElement)
- scenario: Paste <span style="font-style:normal"><em style="font-style:inherit">word</em></span>. The browser renders upright, but the tag sets italic and the declaration reader leaves it on. The same happens with <strong style="font-weight:unset"> inside a regular-weight parent because unset inherits font weight.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inherited CSS values are applied after the tag default as unrecognized values
- confidence: sure

## A decoration reset through the line longhand leaves the tag's decoration in the pasted text
- where: packages/text-dom/src/runStyle.ts:222 (readDecoration)
- scenario: Paste <u style="text-decoration-line:initial">word</u>. The initial line value is none, overriding the browser's underline for the tag. The longhand fallback leaves initial unresolved, so the tag fallback restores the underline in the pasted run.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only the shorthand resolves initial
- confidence: sure

## Removing bold at a caret discards a regular run weight that the same patch preserves over a range
- where: packages/text-dom/src/selectionStyling.ts:163 (applyStyle)
- scenario: In a 700-weight node with a 300-weight run, call applyStyleToSelection({bold:false}) inside that run and type. The next character gets weight 400. Applying the same patch over selected text in that run keeps weight 300 through unboldOverRange. In a regular node the caret path instead drops 300 and inherits the node weight.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the caret path computes unbolding from the node alone
- confidence: sure

## The ended session's range can stay retained while the editor is idle
- where: packages/text-dom/src/sessionState.ts:21 (useSessionState)
- scenario: Select text in a large rich-text node and end the edit without starting another. useTextEdit moves publishing to the new session before clearSelection. The setter compares the reset with the new session's empty default and returns prior, leaving the old selection's full run array held in state while the hook stays mounted. Clearing should release that data.
- evidence: read
- severity: low
- fix:
- size: line
- cause: equality against the default suppresses a state update across sessions
- confidence: sure

## A caret requested while an existing edit has no container is lost on remount
- where: packages/text-dom/src/startEdit.ts:27 (useStartEdit)
- scenario: Start editing a, put the caret at offset 2, remove the container, and call startEdit('a',{caret:'end'}) before restoring the container. The call records the request in initialCaretRef, but the replacement overlay uses the carried offset 2 ahead of that ref. The latest explicit caret request should win while preserving the carried draft.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/useTextEdit.ts, packages/text-dom/src/overlayCarry.ts
- size: function
- cause: the deferred caret request and carried selection have separate precedence
- confidence: sure

## A copied hard-break stand-in can add a second break between blocks
- where: packages/text-dom/src/pasteRuns.ts:73 (visitElement)
- scenario: Paste two paragraphs where the first ends in the overlay's data-break="2028" stand-in and the second starts with b. The replacement U+2028 is written as ordinary text because the writer's keep mode only tracks LF as a break. The first paragraph then queues a separate LF, producing "a\u2028\nb" and an extra blank line. A preserved LF in the same position already fulfills the block boundary.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/pasteWriter.ts
- size: function
- cause: restored non-LF hard breaks bypass line state
- confidence: sure

## Appending text after an emoji split across runs inherits its invisible half's style
- where: packages/text-dom/src/runSplice.ts:48 (runStyleAt)
- scenario: A stored run array splits 😀 into a bold high surrogate and a regular low surrogate. Layout draws the whole emoji bold. When the text property changes from 😀 to 😀!, respellRuns calls runStyleAt at offset 2 and the exclamation mark inherits regular from the low surrogate. Typing after the same emoji in the overlay inherits bold because its DOM writer rejoins the pair first.
- evidence: read
- severity: low
- fix:
- size: function
- cause: style lookup walks authored runs before rejoining split code points
- confidence: sure

## Pasting an underlined phrase underlines atomic inline boxes inside it
- where: packages/text-dom/src/runStyle.ts:227 (readDecoration)
- scenario: Paste <u>a<span style="display:inline-block">b</span>c</u>. The source underline does not propagate into the inline-block's contents. The reader carries the parent's underline into b anyway and merges all three letters into an underlined run.
- evidence: read
- severity: low
- fix: packages/text-dom/src/pasteRuns.ts
- size: function
- cause: decoration propagation treats atomic inline boxes as ordinary inline content
- confidence: sure

## Files read

packages/text-dom/src/pasteRuns.ts
packages/text-dom/src/pasteWriter.ts
packages/text-dom/src/pbt.fixture.ts
packages/text-dom/src/publishedRange.ts
packages/text-dom/src/runSizeCss.ts
packages/text-dom/src/runSplice.ts
packages/text-dom/src/runStyle.ts
packages/text-dom/src/selectionStyling.ts
packages/text-dom/src/sessionState.ts
packages/text-dom/src/startEdit.ts

<!-- done: 13 findings, files read: 10 -->
