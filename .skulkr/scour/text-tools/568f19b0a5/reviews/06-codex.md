# text-tools single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on editing lifecycle, text insertion and picking, and level-of-detail painting.

## Findings

- **The text detail ladder ignores a run's relative font scale** (medium). `packages/text-tools/src/node/textLadder.ts:36` uses each run's explicit or inherited font size when choosing a detail rung, without applying `fontScale`. Layout uses that multiplier for measuring and painting runs. A run enlarged with a relative size can remain hidden or appear as a placeholder bar even at a zoom where its glyphs meet the full-detail threshold.
