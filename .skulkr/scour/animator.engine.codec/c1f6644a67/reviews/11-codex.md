# animator.engine_1 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of animator API and axis adapters, completion handling, and voice cue, rate, and replay paths.

## Spring replay can miss the frame that crosses its cue time

`packages/animator/src/engine/codec.ts:199` checks waiting springs before advancing their shared clock for the frame. If a forward frame starts before a rewound spring's cue and ends after it, the spring still contributes its held first position to that frame. The replay only catches up on the following frame. Near uneven frame intervals, the rendered result briefly depends on whether a frame landed just before or just after the cue. Account for starts crossed by the current frame before publishing its values.

The replay test covers stepping exactly to the cue before advancing again. Static inspection found the different ordering when one step crosses the cue.
