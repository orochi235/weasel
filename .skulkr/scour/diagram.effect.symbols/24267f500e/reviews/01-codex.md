# diagram.effect.part2_3 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of the runner hook and clock adapter, stage definitions and parameter formatting, and effect symbols.

## Very small numeric parameter values can display as zero

`packages/diagram/src/effect/stageTypes.ts:28` formats the value with the step's decimal places. The shared precision helper caps its result at 20 places, which keeps `toFixed` safe but can round distinct fine-grained values to the same text. A stage can run with a nonzero parameter while showing zero in its summary. Fall back to significant digits or scientific notation when fixed precision would erase the configured step.
