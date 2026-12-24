# text-shaping findings

## SCRIPT_NAMES claims every script through Unicode 17 but omits Chisoi
- where: packages/text-shaping/src/scripts.ts:14 (SCRIPT_NAMES)
- scenario: on a runtime whose Unicode is 17, a Chisoi letter is not `\p{Script=Unknown}`, so `SHARED` misses it; `scriptOf` then tests it against every regex in the table (~170) and returns null, so Chisoi text joins its neighbors' piece (shaped as, say, Latin) instead of getting a piece of its own, and costs a full table scan per character. Unicode 17 added Beria_Erfe, Chisoi, Sidetic, Tai_Yo and Tolong_Siki; the list has four of them.
- evidence: read (list compared against Unicode 13–17 additions; `Chisoi` appears nowhere in the repo)
- severity: low
- fix: packages/text-shaping/src/scripts.ts
- size: line
- cause: missing table entry
- confidence: likely

## Every script piece copies the whole text into the WebAssembly heap
- where: packages/text-shaping/src/shaper.ts:166 (HarfBuzzShaper.#piece)
- scenario: `buffer.addText(text, start, end - start)` runs harfbuzzjs's `string_to_utf16_ptr(text)` over the entire string for each piece, so shaping costs O(text length × piece count). Japanese prose alternates Han and Hiragana every few characters, so a 2,000-character paragraph with ~600 pieces copies ~1.2M code units into wasm memory (malloc + write + free each time) to shape 2,000 characters. Only a few characters of context on each side are needed (HarfBuzz reads at most 5 of pre/post context).
- evidence: read (vendor/harfbuzzjs/index.js:1824–1828)
- severity: low
- fix: packages/text-shaping/src/shaper.ts
- size: function
- cause: full-text copy per piece; context could be sliced
- confidence: sure

## HarfBuzz buffers are freed only by the garbage collector's finalizers
- where: packages/text-shaping/src/shaper.ts:165 (HarfBuzzShaper.#piece)
- scenario: each piece creates `new hb.Buffer()` and never releases it; harfbuzzjs frees `hb_buffer_t` only from a `FinalizationRegistry` callback (vendor/harfbuzzjs/index.js:9–14, 1801). A layout pass shaping many strings allocates wasm-side buffers (sized to the text, plus glyph info/position arrays) faster than finalizers run, since the JS wrappers are tiny and put no pressure on the JS heap; WebAssembly memory grows and never shrinks. One buffer per shaper reused with `reset`/`clearContents`, or an explicit destroy after reading the glyphs, would bound it.
- evidence: read
- severity: low
- fix: packages/text-shaping/src/shaper.ts
- size: function
- cause: native resource left to finalization
- confidence: likely

## Files read
packages/text-shaping/src/__fixtures__/fonts.ts
packages/text-shaping/src/index.ts
packages/text-shaping/src/pbt.fixture.ts
packages/text-shaping/src/scripts.ts
packages/text-shaping/src/shaper.ts

<!-- done: 3 findings, files read: 5 -->
