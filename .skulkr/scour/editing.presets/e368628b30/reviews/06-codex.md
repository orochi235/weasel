# editing.presets — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered preset composition, selection dependencies, tool mounting, shortcut routing, and group entry.

## Double-click group entry ignores the select tool's custom picker

Low severity. Confirmed by source inspection in `packages/editing/src/presets/select.ts:18`. The preset wires group entry straight to the canvas's default best-hit picker, while the select tool built in `presets/tools.ts:27` honors the host's custom `pickBest`. With overlapping groups, a host can make a press select a different target from the default hit. The double-click can then enter the wrong group relative to the preceding press. The group-entry integration should use the same target policy as the select tool.
