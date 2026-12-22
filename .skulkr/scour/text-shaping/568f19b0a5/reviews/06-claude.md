# text-shaping findings

## `shape` copies the whole text into WebAssembly once per script piece, so text with many script changes costs quadratic time
- where: packages/text-shaping/src/shaper.ts:165 (HarfBuzzShaper.#piece)
- scenario: a Japanese run such as a 5,000-character paragraph alternating kanji and kana (`東京都に住んでいます…`). `scriptPieces` cuts it at every Han/Hiragana/Katakana change, so it yields thousands of pieces. Each `#piece` calls `buffer.addText(text, start, end - start)`, and harfbuzzjs's `addText` (vendor/harfbuzzjs/index.js:1824) runs `string_to_utf16_ptr(text)` on the *whole* string: a JS loop over every code unit plus a malloc'd copy. So a paragraph costs pieces × length, around 10M code units for this example, where HarfBuzz reads only a few characters of context on each side. Each piece also allocates a fresh `hb.Buffer` that only the FinalizationRegistry frees, and no finalizer can run during the synchronous loop, so every buffer stays on the wasm heap until the call returns. The work should be linear: pass a bounded context window, such as `text.slice(max(0, start - C), min(len, end + C))` with the matching item offset, add the slice origin back onto each cluster, and reuse one buffer (`clearContents`) across pieces.
- severity: medium
- fix: packages/text-shaping/src/shaper.ts
- size: function
- cause: full text marshalled per piece
- confidence: likely

## A face's glyph outline cache has no bound
- where: packages/text-shaping/src/shaper.ts:216 (HarfBuzzShaper.glyphD)
- scenario: `rec.paths` keeps every glyph's command list for as long as the face's `ArrayBuffer` lives, with no limit. Shapings are capped at `SHAPE_CACHE_LIMIT` and feature settings at `FEATURE_CACHE_LIMIT`. With a CJK face (tens of thousands of glyphs, each outline dozens of `{type, values}` objects), a long-running editor that keeps showing new text keeps adding outlines until it holds most of the font as JS objects, tens to hundreds of MB, while the font stays registered. It should drop its entries at a limit, the way `shapes` does.
- severity: low
- fix: packages/text-shaping/src/shaper.ts
- size: line
- cause: cache without a bound
- confidence: sure

## Files read
packages/text-shaping/src/__fixtures__/fonts.ts
packages/text-shaping/src/index.ts
packages/text-shaping/src/pbt.fixture.ts
packages/text-shaping/src/scripts.ts
packages/text-shaping/src/shaper.ts

<!-- done: 2 findings, files read: 5 -->
