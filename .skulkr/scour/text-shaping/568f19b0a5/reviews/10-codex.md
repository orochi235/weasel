# text-shaping single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on shaping runs, font and glyph reuse, script mapping, and cache footprint.

## Findings

- **The shape cache limits entries without accounting for their size** (existing ledger finding, still present). `packages/text-shaping/src/shaper.ts:145` puts the full text in each cache key, and lines 149–151 retain the shaped result with an entry-count limit. During ordinary editing of a long text, many revisions can be cached at once. Memory held for one face can grow substantially before the cache clears.

No new distinct finding confirmed in this pass.
