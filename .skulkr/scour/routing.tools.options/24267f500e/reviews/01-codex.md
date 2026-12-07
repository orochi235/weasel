# routing.tools_2 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on tool lifecycle, mode defaults, option values and tunings, tool shortcuts, and wheel stepping.

## Findings

- **A mode can miss its default tool when the tool registers after entry** (medium). `packages/routing/src/tools/useModeDefaultTool.ts:33` resolves the default against the currently available tools and records the mode as entered even when none of its defaults are available. Tool availability changes do not trigger the effect, and the follow callback at line 41 skips an unchanged mode. A tool that becomes available afterward can remain inactive until the user switches modes or selects it manually.
