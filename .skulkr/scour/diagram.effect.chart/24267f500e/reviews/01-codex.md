# diagram.effect.part1_1 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of the effect chart and editor entry points, chain rewiring, pipeline diagnostics, and group edits.

## Pipeline checker can confuse distinct endpoints with dotted names

`packages/diagram/src/effect/check.ts:119` identifies each input and feeding output by joining the stage ID and port ID with a dot. The IDs may themselves contain dots. Distinct stage and port pairs can therefore compare as the same endpoint, leading the checker to report a duplicate connection where both wires are valid. Use structured endpoint keys for comparison and keep the dotted form for display.
