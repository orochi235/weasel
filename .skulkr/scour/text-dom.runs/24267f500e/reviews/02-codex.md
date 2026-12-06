## Pasting preserve-spaces markup keeps tabs
- where: packages/text-dom/src/pasteRuns.ts:164 (htmlToRuns)
- scenario: Pasting <code>&lt;span style="white-space-collapse: preserve-spaces"&gt;a[TAB]b&lt;/span&gt;</code> produces a tab between a and b. In this mode CSS turns tabs into ordinary spaces, as it does segment breaks.
- evidence: read
- severity: low
- fix:
- size: line
- cause: normalization only replaces line feeds
- confidence: sure

## A display-none first table cell adds a phantom column on paste
- where: packages/text-dom/src/pasteRuns.ts:151 (htmlToRuns)
- scenario: Pasting <code>&lt;table&gt;&lt;tr&gt;&lt;td style="display:none"&gt;x&lt;/td&gt;&lt;td&gt;a&lt;/td&gt;&lt;/tr&gt;&lt;/table&gt;</code> produces a leading tab before a, even though a is the first displayed cell.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cell position uses DOM siblings after traversal skips undisplayed cells
- confidence: sure

## Pasted nested tables can join two outer rows with a tab
- where: packages/text-dom/src/pasteRuns.ts:151 (htmlToRuns)
- scenario: Paste a table whose first row contains A and whose second row has two cells. The first cell contains a nested table with B in its first row and an empty cell in its second row. The second outer cell contains C. The empty nested cell resets rowWritten, so opening the outer cell for C leaves the pending line break in place and yields A\nB\n\tC instead of A\nB\tC.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested rows share the outer row's write state
- confidence: sure

## Large run inserts can throw during splice
- where: packages/text-dom/src/runSplice.ts:21 (replaceRunRange)
- scenario: A consumer replaces an empty range with a document containing 200,000 separately styled runs, for example imported text with alternating styles. On engines such as V8 the spread passes each run as a separate argument to push and can exceed the engine's argument limit. The splice should accept the array and return normalized runs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: argument spread over an unbounded insert array
- confidence: sure

## Pasting text ignores inline display changes that create or remove block boundaries
- where: packages/text-dom/src/pasteRuns.ts:185 (htmlToRuns)
- scenario: Pasting <code>&lt;span style="display:block"&gt;a&lt;/span&gt;&lt;span style="display:block"&gt;b&lt;/span&gt;</code> joins the two lines as ab. Conversely, two divs styled display:inline are split onto separate lines. Inline display already determines whether the walker skips elements entirely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: block layout is inferred only from tag name
- confidence: sure

## Relative font weights lose bold emphasis on paste
- where: packages/text-dom/src/runStyle.ts:175 (styleStateFromElement)
- scenario: Copy <code>&lt;span style="font-weight:400"&gt;&lt;span style="font-weight:bolder"&gt;Important&lt;/span&gt;&lt;/span&gt;</code>. CSS makes Important bold, but Number('bolder') fails and the run retains regular weight. A span with lighter under an explicit weight of 700 likewise stays bold when pasted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: relative CSS weights fall through numeric parsing
- confidence: sure

## An explicitly empty run font family is lost when reading the overlay
- where: packages/text-dom/src/runStyle.ts:232 (styleStateFromElement)
- scenario: Edit text with a run whose fontFamily is the empty string, such as a value entered by clearing a font control before commit. runsToDom writes data-font-family="" and resolveRunFace treats the string as an explicit override. The reader ignores the attribute because it is falsy, so the edited run inherits the node font instead.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truthiness check on an exact-value attribute
- confidence: sure

## A styling command can transfer an armed style to a different caret
- where: packages/text-dom/src/selectionStyling.ts:132 (useSelectionStyling)
- scenario: Arm Bold at offset 1 in plain text, move the DOM caret to offset 2, and invoke an Italic command synchronously before selectionchange runs. The patch calculation merges the old Bold into the new Italic and arms both at offset 2. Moving the caret should abandon Bold. Toggling Bold at offset 2 in that window also computes its direction from the old caret's armed Bold.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/useTextEdit.ts
- size: function
- cause: styling commands read the pending patch without checking its caret offset
- confidence: sure

## Toggling Bold across different bold weights first changes them to another bold weight
- where: packages/text-dom/src/selectionStyling.ts:38 (patchForToggle)
- scenario: Select adjacent runs with explicit weights 700 and 900 and invoke Bold. Both are already bold, but styleAtRange gives a mixed numeric weight and rangeWeight returns mixed bold. The command sets both to the 700 preset, requiring a second toggle to turn bold off.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/effectiveRangeStyle.ts, packages/text/src/runs/rangeStyle.ts
- size: function
- cause: mixed numeric weights are treated as mixed bold state
- confidence: sure

## An explicit font size drops the run's baseline shift in the editor
- where: packages/text-dom/src/runStyle.ts:44 (writeRise)
- scenario: A run with fontSize 24 and baselineShift 0.5 in a 16-unit node rises 8 units on the canvas and sits unshifted when editing. With a script also present, the editor substitutes the browser's keyword rise and ignores the explicit shift. An explicit zero then also fails to cancel the rise.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domRuns.ts, packages/text-dom/src/overlayPlace.ts
- size: function
- cause: baseline CSS lacks the inherited font size for absolutely sized runs
- confidence: sure

## A run that switches a node's superscript to subscript receives both script adjustments in the editor
- where: packages/text-dom/src/runStyle.ts:39 (writeRise)
- scenario: Edit a superscript node and make one run subscript. The canvas resolves that run using the subscript preset alone. The overlay placement already shrinks and raises the entire node for superscript, then the run applies the subscript preset relative to that shrunk and raised node. The run jumps in size and baseline when editing starts or ends.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domRuns.ts, packages/text-dom/src/overlayPlace.ts, packages/text-dom/src/overlayBaseline.ts
- size: design
- cause: run script adjustments compound with the node script instead of overriding it
- confidence: sure

## Files read

packages/text-dom/src/pasteRuns.ts
packages/text-dom/src/pbt.fixture.ts
packages/text-dom/src/publishedRange.ts
packages/text-dom/src/runSplice.ts
packages/text-dom/src/runStyle.ts
packages/text-dom/src/selectionStyling.ts

<!-- done: 11 findings, files read: 6 -->
