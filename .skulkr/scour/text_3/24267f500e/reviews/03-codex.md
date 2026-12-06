## The markdown reader rescans long runs of asterisks quadratically
- where: packages/text/src/runs.ts:315 (readRuns)
- scenario: Paste a long row of asterisks, as in a generated separator. With the default grammar, reading a row of 60,000 asterisks scans the remaining suffix 20,000 times, doing about 600 million character comparisons in a single read. A delimiter run can be counted once and consumed from that count.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: recounts the full delimiter suffix after each marker
- confidence: sure

## The markdown writer drops combinations that composite markers can spell
- where: packages/text/src/runs.ts:256 (spelled)
- scenario: Define a marker `!` for bold and italic and a marker `~` for underline. A run with all three flags serializes as underline alone because it matches neither an exact marker nor individual bold or italic markers. The reader can decode all three from `!~text~!`.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: spellability requires an exact marker or singleton markers
- confidence: sure

## A range of different bold weights reports mixed bold
- where: packages/text/src/runs/effectiveRangeStyle.ts:21 (rangeWeight)
- scenario: Select adjacent words with explicit weights 600 and 700. Both satisfy the renderer's bold threshold, but the effective selection reports MIXED for bold as well as weight. A toolbar reading the effective selection should show Bold on and only the numeric weight as mixed.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/rangeStyle.ts, packages/text-dom/src/useTextEdit.ts
- size: design
- cause: numeric weight agreement is reduced before bold agreement is computed
- confidence: sure

## A range can report mixed fill when every run is unfilled
- where: packages/text/src/runs/inheritedStyle.ts:29 (inheritedValue)
- scenario: On an outline-only node with `fill: null`, select across an inherited run and a run with explicit `fill: null`. Both resolve to no fill, yet the comparison sees undefined versus null and reports MIXED, which survives effectiveRangeStyle.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: inherited no-fill is compared in a different representation
- confidence: sure

## A long custom marker stalls markdown output even when no run uses it
- where: packages/text/src/runs/delimiterRuns.ts:86 (toggleSpellings)
- scenario: Give `*` markers of repeat 1 for italic, 2 for bold, 3 for strikethrough, and 100,000 for underline. Writing one bold word followed by one italic word enters the fitter because the three adjacent asterisks would toggle strikethrough. Even though neither word is underlined, the fitter tries every count up to 200,000 and greedily consumes each count from scratch, performing billions of marker lookups for two words.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: enumerates all character counts up to twice the largest repeat
- confidence: sure

## Markdown markers can split an emoji into two invalid Unicode units
- where: packages/text/src/runs.ts:242 (runsToMarkdown)
- scenario: Serialize `[{ text: '\uD83D', bold: true }, { text: '\uDE00' }]`. The joined authored text is 😀, and layout already handles this authored split by assigning the whole character to the first run. The writer inserts closing asterisks between the halves. When the Markdown is encoded as UTF-8, each isolated surrogate becomes a replacement character, so reading the exported text loses the emoji.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: serializes style boundaries before rejoining split surrogate pairs
- confidence: sure

## Files read

packages/text/src/runs.ts
packages/text/src/runs/codePointCuts.ts
packages/text/src/runs/delimiterRuns.ts
packages/text/src/runs/effectiveRangeStyle.ts
packages/text/src/runs/flagRange.ts
packages/text/src/runs/inheritedStyle.ts

<!-- done: 6 findings, files read: 6 -->
