## Fallback serialization adds italic to an unstyled span to preserve styling elsewhere

- where: packages/text/src/runs.ts:251 (runsToMarkdown)
- scenario: Use a custom grammar with `*` for italic, `**` for bold and `***` for underline. Serialize plain `a`, then 100 letters marked both bold and italic, then italic `c`. The fallback can put italic on `a` for cost 64, toggle bold at the next boundary and toggle it off before `c`. Every solution that leaves `a` plain loses at least one flag across the 100 letters, since no run of stars toggles exactly bold and italic. The fitter therefore introduces italic on `a` even though the writer's loss policy is to drop flags it cannot spell.
- evidence: read
- severity: medium
- fix: packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: finite penalty for adding unrequested flags
- confidence: sure

## Duplicate delimiter definitions silently make one marker unreadable

- where: packages/text/src/runs.ts:147 (RunGrammar)
- scenario: A caller combines two extension definitions that each use `~` repeated twice, one for strikethrough and one for underline. Both satisfy the documented marker constraints. The reader always selects the first definition at that length, while the writer initially selects the definition for the requested flag and then silently drops the second style after checking its spelling. Reject the ambiguous grammar so the caller can choose distinct spellings.
- evidence: read
- severity: low
- fix: packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: colliding marker spellings pass grammar validation
- confidence: sure

## Markdown can make text bold when an explicit weight makes it regular

- where: packages/text/src/runs.ts:186 (flagsOf)
- scenario: Serialize `{ text: 'Regular', bold: true, fontWeight: 400 }`, a combination the StyledRun docs expressly allow and resolve by giving the numeric weight precedence. The scene renderer uses weight 400, but the writer emits `**Regular**`, which reads back as weight 700. Dropping the numeric weight for this format should also drop the superseded bold preset.
- evidence: read
- severity: low
- size: line
- cause: raw bold flag checked without its weight override
- confidence: sure

## Files read

packages/text/src/runs.ts

<!-- done: 3 findings, files read: 1 -->
