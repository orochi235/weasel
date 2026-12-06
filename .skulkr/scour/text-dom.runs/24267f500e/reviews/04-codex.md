## Pasted inline-styled blocks lose their line boundaries
- where: packages/text-dom/src/pasteRuns.ts:185 (htmlToRuns)
- scenario: Clipboard HTML `<span style="display:block">one</span><span style="display:block">two</span>` yields `onetwo` instead of `one\ntwo`. The inverse also happens when adjacent divs explicitly use `display:inline`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: block boundaries use tag names alone
- confidence: sure

## Pasted table rows can inherit a previous row's text state
- where: packages/text-dom/src/pasteRuns.ts:151 (htmlToRuns)
- scenario: Paste `<table><tr><td>a</td></tr><tr><td style="display:none">x</td><td>b</td></tr></table>`. The first cell of the second row is skipped, so opening the second cell sees the previous row's `rowWritten`, clears the row break, and emits `a\tb` instead of `a\nb`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: row state resets only when visiting a row's first DOM cell
- confidence: sure

## Paste leaves tabs intact under preserve-spaces
- where: packages/text-dom/src/pasteRuns.ts:164 (htmlToRuns)
- scenario: `<span style="white-space-collapse:preserve-spaces">a&#9;b</span>` produces `a\tb` instead of `a b`. This CSS mode converts tabs as well as segment breaks to spaces.
- evidence: read
- severity: low
- fix:
- size: line
- cause: whitespace conversion matches only line feeds
- confidence: sure

## Public run splicing duplicates text given backward endpoints
- where: packages/text-dom/src/runSplice.ts:27 (replaceRunRange)
- scenario: A host passes the anchor and focus offsets of a backward selection, calling `replaceRunRange([{text:'abcd'}], 3, 1, [{text:'X'}])`. It returns `abcXbcd`, duplicating `bc`. The range should be normalized or treated as empty under the package's inverted-range convention, without overlapping the preserved prefix and suffix.
- evidence: read
- severity: low
- fix:
- size: function
- cause: prefix and suffix use unchecked endpoints independently
- confidence: sure

## Large rich-text pastes can throw before inserting anything
- where: packages/text-dom/src/runSplice.ts:21 (replaceRunRange)
- scenario: Paste a large exported table or document whose many alternating plain and bold fragments produce 200,000 runs. Spreading the copied runs into one `push` exceeds common browser engines' argument limits and throws a RangeError after the paste handler has canceled the native paste. The runs should be appended without a variadic call.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded run array spread as function arguments
- confidence: sure

## The overlay drops a run's explicit rise when the run also sets its size
- where: packages/text-dom/src/runStyle.ts:44 (writeRise)
- scenario: Edit text with a 20-unit node font and a run carrying `{fontSize: 24, baselineShift: 0.25}`. The canvas raises that run by 5 units, but the edit overlay leaves it on the baseline. With a script also set, the overlay uses the browser's keyword rise even when `baselineShift: 0` explicitly cancels the rise.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domRuns.ts
- size: function
- cause: absolute font size bypasses numeric vertical alignment
- confidence: sure

## The overlay applies a run's script on top of the node's script
- where: packages/text-dom/src/runStyle.ts:38 (writeRise)
- scenario: Edit a superscript node with a subscript run. The canvas uses the run's subscript preset against the unscaled node size. The overlay has already shrunk and raised the entire node for superscript, then shrinks the run again and lowers it from the superscript baseline. A relative size or rise override on a run inheriting the node script has the same incorrect reference size or baseline.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domRuns.ts, packages/text-dom/src/overlayPlace.ts, packages/text-dom/src/overlaySmallCaps.ts
- size: design
- cause: run script CSS has no access to the unmodified node size or baseline
- confidence: sure

## Pasting oblique text drops its slant
- where: packages/text-dom/src/runStyle.ts:186 (styleStateFromElement)
- scenario: Paste `<span style="font-style:oblique">slanted</span>` from a styled page. The text arrives upright because the DOM reader recognizes only the italic and normal keywords. The run model can keep the emphasis with its italic flag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: CSS oblique style is ignored
- confidence: sure

## Pasting relative font weights loses changes in bold emphasis
- where: packages/text-dom/src/runStyle.ts:176 (styleStateFromElement)
- scenario: Paste `<span style="font-weight:bolder">bold</span>` under normal weight, or `<b><span style="font-weight:lighter">regular</span></b>`. The first arrives unbolded and the second stays bold. The relative CSS weights should resolve against their parent before deciding whether to keep bold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: relative weight keywords fall through numeric parsing
- confidence: sure

## Explicit decoration resets on semantic tags still paste with decoration
- where: packages/text-dom/src/runStyle.ts:167 (styleStateFromElement)
- scenario: Paste `<s style="text-decoration:none">current price</s>`. The source text has no strike, but the pasted run is struck through. The tag's own default decoration should yield to its CSS declaration while an ancestor's decoration continues to propagate.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tag defaults are added before checking the element's own decoration declaration
- confidence: sure

## The bold shortcut turns bold on across selections that are already uniformly bold
- where: packages/text-dom/src/selectionStyling.ts:37 (patchForToggle)
- scenario: Select adjacent runs with explicit weights 700 and 900 in a regular node and press Cmd+B. The text stays bold and both runs become weight 700. Both runs already carry bold visually, so the shortcut should take bold off.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/rangeStyle.ts, packages/text/src/runs/effectiveRangeStyle.ts
- size: design
- cause: mixed numeric weights are treated as mixed boldness
- confidence: sure

## Styling immediately after moving the caret can carry armed styles to the new position
- where: packages/text-dom/src/selectionStyling.ts:132 (useSelectionStyling)
- scenario: Arm bold at offset 0. In one host event handler, move the DOM caret to offset 2 and call `applyStyleToSelection({italic:true})` before the deferred `selectionchange`. The command reads the new offset but merges the old pending bold, then re-arms both keys at offset 2. The next character gets bold and italic instead of just italic. The toggle path also reads the old pending style before deciding which way to toggle.
- evidence: read
- severity: low
- fix: packages/text-dom/src/useTextEdit.ts
- size: function
- cause: pending style is read without checking its caret offset
- confidence: sure

## Pasted text ignores an explicit reset of inherited whitespace preservation
- where: packages/text-dom/src/pasteRuns.ts:47 (spaceMode)
- scenario: `<pre><span style="white-space:initial">a   b</span></pre>` pastes with all three spaces. The initial CSS value is normal, so the nested text should paste as `a b`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: initial falls through to the inherited whitespace mode
- confidence: sure

## Combined font-variant declarations lose small caps when read back from the DOM
- where: packages/text-dom/src/runStyle.ts:134 (cssFontVariant)
- scenario: A host uses the exported `domToRuns` on `<span style="font-variant:small-caps oldstyle-nums">abc</span>`. The browser renders small caps and exposes `small-caps` through the caps longhand, but the reader checks the combined shorthand first and drops the caps setting.
- evidence: read
- severity: low
- fix:
- size: line
- cause: complete shorthand is compared to a single caps keyword
- confidence: sure

## A nested percent font size is ignored when its parent sets an absolute size
- where: packages/text-dom/src/runStyle.ts:208 (styleStateFromElement)
- scenario: A host round-trips `<span style="font-size:20px">a<span style="font-size:50%">b</span></span>` through the exported DOM serializers. The child is read with both `fontSize:20` and `fontScale:0.5`. The absolute size takes precedence on write, so the 10px child becomes 20px.
- evidence: read
- severity: low
- fix:
- size: function
- cause: relative size is recorded beside the inherited absolute size
- confidence: sure

## The property-test model treats paint key order as a style difference
- where: packages/text-dom/src/pbt.fixture.ts:108 (keyOf)
- scenario: Give `fromUnits` adjacent units with identical solid fills built as `{paint:{kind:'solid',color:'red'}}` and `{paint:{color:'red',kind:'solid'}}`. The model yields two runs, while the production splice normalizer merges them. The fixture can reject a correct result when a test supplies equivalent paints assembled in different property orders.
- evidence: read
- severity: low
- fix:
- size: function
- cause: style key sorting does not extend to nested paint objects
- confidence: sure

## Files read

packages/text-dom/src/pasteRuns.ts
packages/text-dom/src/pbt.fixture.ts
packages/text-dom/src/publishedRange.ts
packages/text-dom/src/runSplice.ts
packages/text-dom/src/runStyle.ts
packages/text-dom/src/selectionStyling.ts

<!-- done: 16 findings, files read: 6 -->
