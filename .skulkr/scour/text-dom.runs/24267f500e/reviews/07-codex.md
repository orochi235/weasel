## An empty nested table can turn its enclosing cell's tab into a line break

- where: packages/text-dom/src/pasteWriter.ts:131 (createPasteWriter.openCell)
- scenario: Paste an outer row with `a` in its first cell and a two-column empty nested table followed by `b` in its second cell. Closing the inner cell clears the outer cell's fresh state. The inner row boundary then discards the pending outer tab and queues a line break, yielding `a\nb` instead of keeping `b` in the second outer column.
- evidence: read
- severity: low
- fix: packages/text-dom/src/pasteWriter.ts, packages/text-dom/src/pasteCells.ts
- size: design
- cause: nested cells share one unscoped separator and fresh-cell state
- confidence: sure

## Paste gives overlay stand-ins their parent's visibility

- where: packages/text-dom/src/pasteRuns.ts:73 (visitElement)
- scenario: Clipboard HTML includes an overlay stand-in with its own inline `visibility:hidden` under a visible parent. Paste includes the underlying hard break or substituted character anyway. A stand-in with `visibility:visible` inside a hidden parent has the reverse problem. The adjacent BR branch already applies the element's own visibility.
- evidence: read
- severity: low
- fix: packages/text-dom/src/pasteRuns.ts
- size: line
- cause: stand-ins bypass element visibility resolution
- confidence: sure

## Paste makes strong text bold even where the browser resolves the weight to regular

- where: packages/text-dom/src/runStyle.ts:155 (readTag)
- scenario: Paste `<span style="font-weight: 300"><strong>word</strong></span>`. The browser's default relative weight for strong resolves to 400, while the tag reader forces bold and discards the parent's weight. Conversely an explicit `font-weight: inherit` on strong under a regular parent also still pastes bold.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/runStyle.ts
- size: function
- cause: the tag default overwrites inherited weight before CSS overrides resolve
- confidence: sure

## Clearing bold at the caret can discard an explicit regular weight

- where: packages/text-dom/src/selectionStyling.ts:163 (useSelectionStyling.applyStyle)
- scenario: On a node with weight 400, put the caret at the end of a run with weight 300 and apply `{ bold: false }` through `applyStyleToSelection`. The next typed character uses weight 400 because the armed patch deletes the explicit weight. Applying the same patch to a nonempty selection of that run preserves 300. The caret command should preserve the existing regular weight too.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/selectionStyling.ts, packages/text/src/runs/flagRange.ts
- size: function
- cause: the caret skips the run-aware unbold operation
- confidence: sure

## A caret move requested while the edit container is absent is lost

- where: packages/text-dom/src/startEdit.ts:27 (useStartEdit)
- scenario: Open an edit at offset 1, let its container become null, call `startEdit` on the same id with `{ caret: 'end' }`, and restore the container. The existing edit brings its old selection back because the carried selection takes precedence over the request saved in `initialCaretRef`. The restored edit should place the caret at the end.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/startEdit.ts, packages/text-dom/src/useTextEdit.ts, packages/text-dom/src/overlayCarry.ts
- size: design
- cause: a pending caret request is stored as the initial default
- confidence: sure

## Clearing a node flag across all text can appear to work and then revert at commit

- where: packages/text-dom/src/selectionStyling.ts:73 (canRewriteNode)
- scenario: Supply `getRuns` and `setStyle` without `setRuns` or `onChange`. Open an underlined node whose runs include an explicitly underlined word. Select all and toggle underline off. The overlay clears both node and run underlines, but commit saves only the node change, so the explicitly underlined word is still underlined. The whole-text exception should permit just the rewrites whose run changes can be saved.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/selectionStyling.ts
- size: function
- cause: whole-text coverage is treated as proof that no run write is needed
- confidence: sure

## A paste at a numeric caret can split an emoji into two invalid characters

- where: packages/text-dom/src/runSplice.ts:24 (replaceRunRange)
- scenario: Open an edit of `😀` with the documented numeric caret option set to 1. A paste targeting that DOM offset inserts between the two UTF-16 surrogates. The result has a lone surrogate on each side of the inserted text. A caret inside the pair should resolve to a code-point boundary before the splice.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/runSplice.ts, packages/text-dom/src/overlayTyping.ts
- size: function
- cause: the splice cuts raw UTF-16 offsets without snapping
- confidence: sure

## Standalone run rendering raises an absolute-size run by the wrong amount

- where: packages/text-dom/src/runSizeCss.ts:35 (writeRise)
- scenario: Use the public `runsToDom` conversion in a 20px parent outside the editor with a run having `fontSize: 40` and `baselineShift: 0.5`. The fallback in `vertical-align` uses the span's 40px em and raises it by 20px. The parent's 20px size is supposed to stand in for the node size, yielding a 10px rise.
- evidence: read
- severity: low
- fix: packages/text-dom/src/runSizeCss.ts, packages/text-dom/src/domRuns.ts
- size: design
- cause: the standalone fallback resolves em against the run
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

<!-- done: 8 findings, files read: 10 -->
