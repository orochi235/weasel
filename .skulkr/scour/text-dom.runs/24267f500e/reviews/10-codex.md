## A hidden block inserts a line break into visible pasted text
- where: packages/text-dom/src/pasteRuns.ts:81 (visitElement)
- scenario: Pasting `a<div style="visibility:hidden">secret</div>b` yields `a\nb`. The walk applies the block's boundaries even though it contributes no rendered text. The visible text extraction should yield `ab`; a descendant that restores visibility still needs to be visited.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: block boundaries are emitted independently of visibility
- confidence: sure

## Clearing a published range on close retains the previous edit's run data
- where: packages/text-dom/src/sessionState.ts:21 (useSessionState)
- scenario: Select a large rich-text node and close the edit. The new session calls `clearSelection`. The updater uses `NO_RANGE` as its input for the new session, sees the same `NO_RANGE` returned, and keeps the old state object with the old session's full `rangeRuns`. The old document data stays referenced for as long as the host stays idle, even after the node is deleted. Clearing should release the old session's value as well as hide it from renders.
- evidence: read
- severity: low
- fix:
- size: line
- cause: equality bailout ignores the stored session
- confidence: sure

## A caret move requested while the editor has no container is lost on remount
- where: packages/text-dom/src/startEdit.ts:27 (useStartEdit)
- scenario: Start an edit and place the caret in the middle. Set the documented nullable container to null so the edit is carried, call `startEdit(id, { caret: 'end' })` for the same id, then give the editor a container again. The call only writes `initialCaretRef`, and `useTextEdit` opens with the carried selection in preference to that value. The caret should move to the requested end without losing the carried draft.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/useTextEdit.ts, packages/text-dom/src/overlayCarry.ts
- size: design
- cause: queued caret has lower precedence than the carried selection
- confidence: sure

## Clearing bold at a caret replaces an already regular explicit weight
- where: packages/text-dom/src/selectionStyling.ts:163 (applyStyle)
- scenario: In a weight-700 node with a weight-300 run, apply `{ bold: false }` at the end of the run and type a letter. The caret path arms weight 400 and draws the new letter heavier. The same patch over an existing selection preserves its weight 300 through `unboldOverRange`, so the caret path should preserve the effective regular run weight too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the caret uses a node-only unbold patch
- confidence: sure

## Pasting a strong tag inside light text can add bold
- where: packages/text-dom/src/runStyle.ts:155 (readTag)
- scenario: Paste `<span style="font-weight: 300"><strong>light</strong></span>` from HTML with authored styles. The tag's browser default is relative `bolder`, which resolves to 400 under 300, while `readTag` unconditionally marks it bold and drops the parent's weight. The output adds bold to visually regular text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bold tag defaults are treated as absolute
- confidence: sure

## An empty nested table turns an outer cell's tab into a line break
- where: packages/text-dom/src/pasteWriter.ts:126 (openCell)
- scenario: Paste a row with `A` in its first cell and an empty two-column nested table followed by `B` in its second cell. Entering the nested table's second cell increments the outer pending tab count. Closing the inner cell clears the outer fresh-cell state, and the inner row boundary clears the tabs and queues a line break. The result is `A\nB` instead of `A\tB`.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: nested rows share pending cell boundaries
- confidence: sure

## A pasted line separator at a block end creates an extra line
- where: packages/text-dom/src/pasteWriter.ts:97 (text)
- scenario: Pass `<pre>a&#x2028;</pre><p>b</p>` to `htmlToRuns`. The kept U+2028 is written as part of a word and leaves the writer on a line, so the block boundary adds an LF before `b`. The result has two hard breaks, whereas a terminal LF is reused as the block boundary. The same path handles a restored overlay stand-in for U+2028.
- evidence: read
- severity: low
- fix: packages/text-dom/src/pasteRuns.ts
- size: function
- cause: kept text only tracks LF in its line state
- confidence: sure

## A decoration longhand reset leaves tag-default emphasis on
- where: packages/text-dom/src/runStyle.ts:222 (readDecoration)
- scenario: Paste `<u style="text-decoration-line: initial">plain</u>`. The CSS longhand resets the underline to none. The reader recognizes `initial` through the shorthand only. With a lone longhand the shorthand is empty, and the reader treats `initial` as undeclared and restores the tag's underline.
- evidence: read
- severity: low
- fix:
- size: line
- cause: CSS-wide reset is resolved only for the shorthand
- confidence: sure

## An explicit inherited font style fails to override an italic tag's default
- where: packages/text-dom/src/runStyle.ts:297 (styleStateFromElement)
- scenario: Paste `<span style="font-style: normal"><em style="font-style: inherit">plain</em></span>`. CSS renders the text upright by taking the parent's font style. The tag sets `next.italic` first and the reader ignores `inherit`, so the pasted run is italic. `unset` has the same effect because font style is inherited.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inherited font-style keywords leave the tag default in place
- confidence: sure

## Clipboard extraction drops selectable text inside inline SVG
- where: packages/text-dom/src/pasteRuns.ts:52 (visitChildren)
- scenario: Paste a fragment containing `<span>From </span><svg><text x="0" y="20">Paris</text></svg><span> to Lyon</span>` with `From Paris to Lyon` as its plain-text flavor. The SVG element fails the `HTMLElement` test so its label is skipped. The surviving HTML text prevents fallback, yielding `From to Lyon` with the city missing.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/pasteElements.ts
- size: design
- cause: clipboard traversal skips entire foreign-namespace subtrees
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

<!-- done: 10 findings, files read: 10 -->
