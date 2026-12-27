## An empty nested table can consume the enclosing cell's separator
- where: packages/text-dom/src/pasteWriter.ts:114 (boundary)
- scenario: Paste `<table><tr><td>A</td><td><table><tr><td></td><td></td></tr></table>B</td></tr></table>`. Opening the second outer cell queues a tab. Closing the second inner cell clears the shared freshness flag, so the inner row boundary discards the outer tab and queues a newline. The paste gives `A\nB` instead of `A\tB`.
- evidence: read
- severity: low
- fix: packages/text-dom/src/pasteCells.ts
- size: function
- cause: nested cells share separator state
- confidence: sure

## Clipboard paste drops visible text in inline SVG
- where: packages/text-dom/src/pasteRuns.ts:52 (visitChildren)
- scenario: Paste an HTML fragment containing an inline SVG chart label, such as `Before <svg><text x="0" y="15">Total</text></svg> after`. The pasted runs contain `Before after` because the walk skips the SVG subtree. The visible label should survive as text.
- evidence: read
- severity: low
- fix: packages/text-dom/src/pasteElements.ts
- size: design
- cause: HTML-only traversal
- confidence: sure

## Clipboard paste adds paragraph breaks for hidden blocks
- where: packages/text-dom/src/pasteRuns.ts:81 (visitElement)
- scenario: Pasting `<span>A</span><div style="visibility:hidden">hidden</div><span>B</span>` produces `A\nB` instead of `AB`. The hidden element contributes no text, but its boundaries are emitted as if it did.
- evidence: read
- severity: low
- fix:
- size: function
- cause: block boundaries ignore visibility
- confidence: sure

## A paste at a programmatic caret can split an emoji into two lone surrogates
- where: packages/text-dom/src/runSplice.ts:28 (replaceRunRange)
- scenario: Open an edit on `😀` via the documented numeric caret option with offset 1, then paste `x`. The DOM offset converter accepts that UTF-16 position and the paste path calls the splice there. It produces high surrogate, `x`, low surrogate. The insertion should snap to a character boundary and leave the emoji intact.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domOffsets.ts
- size: function
- cause: splice offsets are not snapped to code-point boundaries
- confidence: sure

## Standalone run rendering raises explicitly sized text by the wrong amount
- where: packages/text-dom/src/runSizeCss.ts:35 (writeRise)
- scenario: Call the exported `runsToDom` in a container with a 20 px font and render a run with `fontSize: 10` and `baselineShift: 0.25`. With no overlay custom property, `vertical-align` resolves its fallback `1em` against the run's own 10 px font. The run rises 2.5 px instead of the specified quarter of the inherited size, 5 px.
- evidence: read
- severity: low
- fix: packages/text-dom/src/domRuns.ts
- size: function
- cause: fallback em resolves against the run size
- confidence: sure

## Pasting a table header loses the header's default bold
- where: packages/text-dom/src/runStyle.ts:154 (readTag)
- scenario: Paste a table fragment with `<th>Total</th>` and no inline font weight. Browsers draw the header bold, but the resulting run carries no bold and renders regular at a regular caret. The paste contract preserves emphasis.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default header weight is omitted
- confidence: sure

## Explicitly inheriting weight or slant cannot override emphasis tags
- where: packages/text-dom/src/runStyle.ts:293 (styleStateFromElement)
- scenario: Paste `<strong style="font-weight:inherit">A</strong><em style="font-style:unset">B</em>` in an ordinary fragment. CSS draws both in the parent style, but the parser leaves the tag defaults in place. The same ordering makes `<strong style="font-weight:bolder"><span style="font-weight:lighter">C</span></strong>` bold at a regular parent: the reader resolves 700 → 900 → 700, while CSS resolves 400 → 700 → 400.
- evidence: read
- severity: low
- fix:
- size: function
- cause: CSS inherited values are resolved after losing the parent value
- confidence: sure

## Unsetting the caps variant loses inherited small caps
- where: packages/text-dom/src/runStyle.ts:129 (cssFontVariant)
- scenario: Put `<span style="font-variant-caps:small-caps">A<span style="font-variant-caps:unset">b</span></span>` through the exported `domToRuns` converter. The child inherits small caps in CSS, but the reader gives it an explicit `normal` override, so writing the runs back turns its small caps off.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unset falls through to the normal variant
- confidence: sure

## Clearing bold at a caret discards the run's light numeric weight
- where: packages/text-dom/src/selectionStyling.ts:163 (applyStyle)
- scenario: At the end of a weight-300 run in weight-400 text, apply the public patch `{ bold: false }` and type. The caret path drops weight 300 through the bold/weight supersession rule, so the new character draws at 400. Applying the same patch to selected characters in that run preserves 300 via `unboldOverRange`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: caret and range unbolding use different weight rules
- confidence: sure

## A caret request made while the edit has no container is lost
- where: packages/text-dom/src/startEdit.ts:27 (useStartEdit)
- scenario: Edit a node at offset 1, set its container to null so the session is carried, and call `startEdit(id, { caret: 'end' })` before restoring the container. The request updates the initial caret ref, but the reopened overlay takes the carried selection first. The documented same-id caret move should take effect when the overlay returns.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/useTextEdit.ts, packages/text-dom/src/overlayCarry.ts
- size: function
- cause: carried selection takes precedence over the later caret request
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
