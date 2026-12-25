## A closing bracket can inherit its direction from a different paragraph
- where: packages/text-shaping/src/scripts.ts:99 (scriptPieces)
- scenario: Shape the multiline string `abc (hello\nשלום)` in a face with Latin and Hebrew. The unmatched Latin opening parenthesis survives the paragraph break, so the closing parenthesis after the Hebrew starts a Latin/LTR piece and HarfBuzz leaves it unmirrored. The opening parenthesis belongs to the previous paragraph. The unmatched close should stay in the Hebrew/RTL piece just as it does when shaping `שלום)` alone.
- evidence: read
- severity: medium
- size: function
- cause: bracket stack spans paragraph separators
- confidence: sure

## Malformed ASCII language tags can silently select localized glyphs
- where: packages/text-shaping/src/shaper.ts:150 (HarfBuzzShaper.shape)
- scenario: An importer passes a comma-separated language preference such as `sd,en` into a run's string-valued `lang`, or supplies it directly to `shape` for Arabic meem. The validation accepts the comma and passes the value to HarfBuzz, whose language canonicalization stops at that punctuation, so it can select the Sindhi form. The API takes a single BCP 47 tag and its diagnostic describes letters, digits, and hyphens. The malformed value should be refused instead of selecting a form from a truncated prefix.
- evidence: read
- severity: low
- size: function
- cause: character encoding check used as language validation
- confidence: likely

## A positive property-run override can make a correct shaper fail coverage
- where: packages/text-shaping/src/pbt.fixture.ts:9 (runs)
- scenario: Run the shaping property tests with `WEASEL_PBT_RUNS=10`. The helper accepts the documented positive integer and passes 10 to fast-check, but the feature-setting property counts at most one read or refusal per run and then requires 30 of each. The override should preserve enough trials for the coverage requirements or scale the requirements to the requested trial count.
- evidence: read
- severity: low
- fix: packages/text-shaping/src/pbt.fixture.ts, packages/text-shaping/src/shaper.pbt.test.ts, packages/text-shaping/src/scripts.pbt.test.ts
- size: function
- cause: configurable trial counts with fixed coverage floors
- confidence: sure

## Distinct valid language tags accumulate for the lifetime of the shaper
- where: packages/text-shaping/src/shaper.ts:191 (HarfBuzzShaper.#piece)
- scenario: A long-running document renderer shapes imports whose language metadata contains different private-use suffixes, such as `en-x-doc00001` and `en-x-doc00002`. Each distinct tag goes through HarfBuzz's process-lifetime language interning via `Buffer.setLanguage`. Resetting the buffer, dropping the face, and evicting the JavaScript shape cache leave those interned strings behind. Memory should stay bounded as documents are replaced.
- evidence: read
- severity: low
- size: design
- cause: unbounded native language interning of document metadata
- confidence: likely

## Files read

packages/text-shaping/src/__fixtures__/fonts.ts
packages/text-shaping/src/index.ts
packages/text-shaping/src/pbt.fixture.ts
packages/text-shaping/src/scripts.ts
packages/text-shaping/src/shaper.ts
<!-- done: 4 findings, files read: 5 -->
