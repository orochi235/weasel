# theme.part1 single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on axis blending, color-source resolution, font and token presentation, and DTCG import.

## Findings

- **The earlier silent drops during DTCG flattening no longer match main.** `packages/theme/src/dtcg/flatten.ts:33` rejects a token at the top level, and line 42 rejects a nested group explicitly.
- **The earlier fractional stacking-rank finding no longer matches main.** `packages/theme/src/blendTheme.ts:50` picks the heaviest value for stacking tokens instead of averaging them.

No new distinct finding confirmed in this pass.
