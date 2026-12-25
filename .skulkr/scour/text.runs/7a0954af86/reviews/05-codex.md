## Unbold can apply the low surrogate's weight to an entire emoji
- where: packages/text/src/runs/flagRange.ts:70 (unboldOverRange)
- scenario: A bold node has an emoji split into runs with weights 300 on the high surrogate and 500 on the low surrogate. Layout gives the emoji weight 300. Unbolding the emoji first preserves 300 across both units, then the low half's iteration snaps its patch across both units and overwrites that with 500. The emoji was already regular and should keep its rendered weight.
- evidence: read
- severity: low
- fix: packages/text/src/runs/codePointCuts.ts
- size: function
- cause: independent snapped writes over one code point
- confidence: sure

## The range inspector counts a low surrogate's discarded styling
- where: packages/text/src/runs/rangeStyle.ts:142 (styleAtRange)
- scenario: A pasted or loaded run array splits an emoji into a bold high surrogate and regular low surrogate. Selecting the emoji reports mixed bold even though resolveRunsInto rejoins the pair and paints the entire emoji bold. The range weight scan has the same mismatch.
- evidence: read
- severity: low
- fix: packages/text/src/runs/effectiveRangeStyle.ts
- size: function
- cause: reading raw runs after snapping only the range endpoints
- confidence: sure

## A selection of two regular weights reports mixed bold
- where: packages/text/src/runs/effectiveRangeStyle.ts:54 (rangeWeight)
- scenario: Select adjacent text explicitly set to weights 300 and 400. The font weight correctly reads mixed, but Bold also reads mixed even with the underlying runs supplied. Both weights are below the bold threshold, so Bold should read false.
- evidence: read
- severity: medium
- size: function
- cause: mixed weights are only checked for unanimous bold
- confidence: sure

## Clearing script over an empty range removes script inheritance
- where: packages/text/src/runs/flagRange.ts:139 (clearScriptOverRange)
- scenario: Clear superscript at a collapsed range in a superscript node. Existing runs are assigned superscript and the node loses its preset, so later unstyled text renders at the normal baseline. An empty range should preserve the node preset.
- evidence: read
- severity: medium
- size: line
- cause: script migration ignores the empty range
- confidence: sure

## Synthetic Greek small caps lose the diaeresis needed after accent removal
- where: packages/text/src/runs/smallCaps.ts:86 (smallCapsText)
- scenario: Render the Greek month name `Μάιος` with `lang: 'el'` in a face that needs synthetic small caps. The accented alpha disappears as a cue when the letters are uppercased separately, and the result reads `ΜΑΙΟΣ`. Greek contextual uppercase gives `ΜΑΪΟΣ`, keeping the hiatus visible.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/textTransform.ts
- size: function
- cause: uppercase synthesis discards context between letters
- confidence: sure

## Adding a language-tagged run elsewhere breaks contextual lowercasing
- where: packages/text/src/runs/textTransform.ts:189 (transformRunTexts)
- scenario: Lowercase Greek `ΟΣ` tagged `el` alongside an English run tagged `en`, even if the English run has no transform. The Greek word changes from correct `ος` to `οσ` because the Greek run now lowercases one code point at a time. The same fallback loses the contextual dotted-I mapping for decomposed Turkish text.
- evidence: read
- severity: medium
- size: function
- cause: paragraph-wide locale equality gates all contextual casing
- confidence: sure

## Host locale affects supposedly locale-independent casing
- where: packages/text/src/runs/textTransform.ts:190 (transformRunTexts)
- scenario: Uppercase untagged English `title` on a Turkish-default host. The undefined locale makes JavaScript use the host's locale, producing `TİTLE` where the documented locale-independent mapping produces `TITLE`. Synthetic small caps uses the same host-dependent default.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/smallCaps.ts
- size: function
- cause: undefined locale selects the host default
- confidence: sure

## Capitalize skips uppercase digraphs that have distinct titlecase forms
- where: packages/text/src/runs/textTransform.ts:223 (transformRunTexts)
- scenario: Capitalize a word beginning with the Croatian letter `Ǆ`. The titlecase table explicitly maps it to `ǅ`, but the uppercase-equality guard skips that entry and leaves `Ǆ`.
- evidence: read
- severity: low
- size: line
- cause: uppercase equality used as a titlecase guard
- confidence: sure

## A single rendered superscript size reads as mixed across weights
- where: packages/text/src/runs/effectiveRangeStyle.ts:81 (inheritedSize)
- scenario: Select superscript text with one regular run and one bold run, both inheriting a 20-unit node size and both using the fallback script metrics. Each renders at 11.66 units. The mixed weight causes the range font size to report mixed without checking each face's actual script scale.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/inheritedStyle.ts
- size: function
- cause: face disagreement treated as size disagreement
- confidence: sure

## An inherited empty fill and explicit no-fill read as mixed
- where: packages/text/src/runs/inheritedStyle.ts:38 (inheritedValue)
- scenario: For outlined text with node paint `{ fill: {} }`, select one run that inherits the fill and another with `fill: null`. The canvas resolves the node's fill to null, so neither run has a fill. The range reader compares the empty record against null and reports mixed.
- evidence: read
- severity: low
- size: line
- cause: inherited fill bypasses paint normalization
- confidence: sure

## Files read

packages/text/src/runs/codePointCuts.ts
packages/text/src/runs/delimiterRuns.ts
packages/text/src/runs/effectiveRangeStyle.ts
packages/text/src/runs/flagRange.ts
packages/text/src/runs/inheritedStyle.ts
packages/text/src/runs/markdownReader.ts
packages/text/src/runs/rangeStyle.ts
packages/text/src/runs/resolveRuns.ts
packages/text/src/runs/smallCaps.ts
packages/text/src/runs/textTransform.ts

<!-- done: 10 findings, files read: 10 -->
