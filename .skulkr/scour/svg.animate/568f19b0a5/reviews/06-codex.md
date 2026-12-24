# svg.part1 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on animation timing and loop composition, SVG scene conversion, and CSS and text styling.

## Findings

- **Earlier loop-loss findings no longer match these paths.** `packages/svg/src/cssAnimation.ts:184` records loop metadata for each resulting property track, and `packages/svg/src/animations.ts:20` counts those tracks when deciding whether the whole clip loops. A looping SMIL clip combined with finite CSS tracks is kept in a nested timeline at line 28.
- **The earlier close-keyframe collision is addressed in the normal range.** `packages/svg/src/animate/css.ts:75` separates offsets that round to the same written percent and resolves collisions at the 100 percent end in a backward pass.

No new distinct finding confirmed in this pass.
