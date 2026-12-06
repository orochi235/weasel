# svg.part2_4 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on SVG text and paint import, marker and scene metadata, region export, and dash resolution.

## Findings

- **Text import ignores whitespace overrides on individual spans** (medium). `packages/svg/src/readRuns.ts:96` decides whether to collapse whitespace for every collected run by inspecting only the outer text element's `xml:space` state. A span that requests preservation inside a normally collapsed label can lose deliberate spaces. A span requesting default handling inside otherwise preserved text can keep spaces that were meant to collapse.
