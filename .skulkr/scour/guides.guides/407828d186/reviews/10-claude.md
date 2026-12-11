# Findings: guides.guides

No defect I would defend to a fixer. Traced and found consistent with their docs: equal-spacing offers and their
re-check loop in `matchSpacing` (terminates, drops snaps the other axis undoes), tie handling in `measureGapSpans`
and `ownGaps`, `distinctGaps`' backward scan, alignment-guide merging and id suffixing, guide ops' inverses before and
after apply (core's recorder inverts only after apply), `useGuides`' ref-ahead-of-render writes, and the layer's
projection (`viewWorldToScreen` is scale and translate only, so axis-aligned guides stay axis-aligned on screen).
The world-length tolerances (1e-3 lines, 1e-6 gaps) are recorded as open in `docs/unruled.md`.

## Files read
packages/guides/src/guides/alignment/derive.ts
packages/guides/src/guides/alignment/finite.ts
packages/guides/src/guides/alignment/index.ts
packages/guides/src/guides/alignment/match.ts
packages/guides/src/guides/alignment/sceneBounds.ts
packages/guides/src/guides/alignment/spacing.ts
packages/guides/src/guides/alignment/types.ts
packages/guides/src/guides/index.ts
packages/guides/src/guides/layer.ts
packages/guides/src/guides/ops.ts
packages/guides/src/guides/sameGuide.ts
packages/guides/src/guides/types.ts
packages/guides/src/guides/useGuides.ts

<!-- done: 0 findings, files read: 13 -->
