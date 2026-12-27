# A glyph's antialiasing band taken along its edge's normal, 2026-12-27

What `glyphCoverage` costs a fragment once its band follows the field's own derivatives instead of the mean slope of
the two axes. Measured on one Apple M2 Max (ANGLE Metal, headless Chromium 1255), which was busy with other work:
full-viewport 1200 × 900 quads through the shipping batch program, 40 samples a variant, interleaved in one page, medians.

| Fragment | Before | After | |
|---|---|---|---|
| batch, not a glyph | 0.0366 ns | 0.0426 ns | +16.5% |
| batch, large glyph | 0.0366 ns | 0.0426 ns | +16.5% |
| batch, small glyph (the taps) | 0.0866 ns | 0.0917 ns | +5.9% |

That is 6.5 µs for each layer covering the whole viewport. `fill-rate.txt` holds the output, with the other ways of
writing the same math: taking the derivatives alone is 6% (`derivOnly`), folding the square roots saves nothing (`sq`),
and branching past it for evenly scaled text costs more than it saves (`stretch`).

`bench.ts.txt` is the script for the second set, which imports `tests/perf/lib/batchFragments.ts` less its eight-slot
chain and knockout variants and the coverage source from before the change.
