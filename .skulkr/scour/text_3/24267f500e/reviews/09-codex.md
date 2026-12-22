## Markdown serialization can turn regular text bold
- where: packages/text/src/runs.ts:186 (flagsOf)
- scenario: Serialize a run with `{ text: 'plain', bold: true, fontWeight: 400 }`. The model says the numeric weight wins and the renderer uses 400, but the writer emits `**plain**`, which reads back at weight 700. The DOM run reader can produce both fields because it preserves the bold preset separately from the explicit numeric weight. The writer should derive the bold marker from the winning weight when the run specifies one.
- evidence: read
- severity: medium
- fix: packages/text/src/runs.ts
- size: function
- cause: raw bold flag bypasses explicit weight precedence
- confidence: sure

## Conflicting custom marker definitions silently disable one style
- where: packages/text/src/runs.ts:148 (RunGrammar)
- scenario: A caller extends the documented custom grammar by adding a one-asterisk underline marker to the default markers while retaining the one-asterisk italic marker. Both entries pass validation. The parser always resolves that spelling to italic, and serializing an underline-only run silently emits plain text. Reversing the two entries instead disables the italic spelling. Conflicting definitions should be rejected when the grammar is accepted.
- evidence: read
- severity: low
- fix: packages/text/src/runs.ts, packages/text/src/runs/delimiterRuns.ts
- size: function
- cause: duplicate delimiter and repeat pairs accepted without validation
- confidence: sure

## Files read

packages/text/src/runs.ts

<!-- done: 2 findings, files read: 1 -->
