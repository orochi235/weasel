# text-shaping findings

## Each script piece copies the whole run's text into WebAssembly, so shaping is quadratic in mixed-script text
- where: packages/text-shaping/src/shaper.ts:162 (HarfBuzzShaper.#piece)
- scenario: `shape(face, text)` with a style run that switches script often (a paragraph mixing Latin with CJK or Arabic, say 20 000 UTF-16 units and 1 000 script changes). `scriptPieces` gives 1 000 pieces, and each `#piece` creates a fresh `hb.Buffer` and calls `buffer.addText(text, start, end - start)`. In harfbuzzjs that is `string_to_utf16_ptr(text)`, which mallocs and copies all of `text` before `hb_buffer_add_utf16` uses only the piece and a few characters of context on each side (`vendor/harfbuzzjs/index.js:1824`). That makes 20 M code units copied for 20 k shaped, and the cost grows with pieces × length. Copying the text once per `shape` call, or passing just the piece with a bounded context window (HarfBuzz reads at most 5 characters of context on each side), would keep it linear. `shapedRuns.ts:61` passes a whole style run, so a run can be as long as a paragraph.
- evidence: read
- severity: low
- fix: packages/text-shaping/src/shaper.ts
- size: function
- cause: whole text re-marshaled per piece
- confidence: likely

## Files read
packages/text-shaping/src/__fixtures__/fonts.ts
packages/text-shaping/src/index.ts
packages/text-shaping/src/pbt.fixture.ts
packages/text-shaping/src/scripts.ts
packages/text-shaping/src/shaper.ts

<!-- done: 1 findings, files read: 5 -->
