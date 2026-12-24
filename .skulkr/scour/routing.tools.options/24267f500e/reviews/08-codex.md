## Nested numeric options silently lose their step bindings
- where: packages/routing/src/tools/toolOptions.ts:182 (toolOptionLeaf)
- scenario: Declare a brush with a numeric size inside the tip group and size.option set to "tip.size". The options row and action params read and write that path, but neither bracket keys nor Shift+wheel can resize it because the step-action builder looks for a literal root child with that name. The step runner also reads the path as a literal key.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptionSteps.ts
- size: function
- cause: step lookup bypasses nested option paths
- confidence: sure

## Starting-value overrides are ignored for nested options
- where: packages/routing/src/tools/toolOptions.ts:138 (withToolOptionDefault)
- scenario: Use withToolOptionDefault(options, "tip.size", 20) in a tool hook with tip.size declared and defaulting to 10. The helper returns the original schema, so the row and action start at 10. It needs to locate and replace the nested leaf while preserving the rest of the group.
- evidence: read
- severity: low
- size: function
- cause: top-level-only schema lookup and update
- confidence: sure

## Chained sibling bounds depend on declaration order
- where: packages/routing/src/tools/toolOptions.ts:270 (toolOptionParams)
- scenario: Declare width capped by capacity and capacity capped by limit, in that order, with held values 80, 60, and 30. Reading the options gives width 60 and capacity 30, violating the width cap against the very params passed to the action. Declaring capacity first yields width 30 for the same values.
- evidence: read
- severity: medium
- size: design
- cause: one in-place bound pass in schema order
- confidence: sure

## Clearing a numeric tool option restores its starting value
- where: packages/routing/src/tools/toolOptions.ts:270 (toolOptionParams)
- scenario: Declare a clearable distance with a numeric default of 12, set it to 20, then clear the field through keepToolOptions. The write stores undefined, but subsequent reads return 12, so the row and tuned action never get the unset value that a clearable numeric pref supports.
- evidence: read
- severity: medium
- size: design
- cause: explicit clear and missing override collapse into the same fallback
- confidence: sure

## A panel edit can revive an older value when it relaxes a sibling bound
- where: packages/routing/src/tools/toolOptions.ts:304 (writeParams)
- scenario: A tool holds width 80 and limit 50, so the action panel shows width 50. A panel submission supplies width 50 and a new limit of 100. The write skips width because it compares against the old effective width of 50. After writing the limit, the action reads 80, losing the submitted width.
- evidence: read
- severity: medium
- size: function
- cause: change detection uses the old bounds for the entire submission
- confidence: sure

## Two canvases following a shared mode can restore the mode's own default on exit
- where: packages/routing/src/tools/useModeDefaultTool.ts:49 (useModeDefaultTool)
- scenario: Two canvases share the active-tool scope and mode registry and both mount select and pen. Start in select, then enter a mode defaulting to pen. The first subscriber captures select and activates pen. The second reads that live slot, captures pen, and makes no change. On exit to a mode with no default, the first puts select back and the second immediately sets pen again.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/useTools.ts
- size: design
- cause: per-canvas restoration state for a shared active slot
- confidence: sure

## Rapid three-line mouse-wheel notches periodically fail to step size
- where: packages/routing/src/tools/toolOptionSteps.ts:108 (wheelSizeAction)
- scenario: Turn a mouse wheel reporting three lines per notch while holding Shift. The wheel channel normalizes that to 48 px and preserves deltaMode 1. Four same-direction notches 50 ms apart produce size steps of 1, 0, 1, and 1, although the wheel stepper promises one step per mouse notch. The action ignores the line-mode information it receives.
- evidence: read
- severity: low
- size: function
- cause: discrete line events treated as pixel travel
- confidence: sure

## Files read

packages/routing/src/tools/toolOptionPrefs.ts
packages/routing/src/tools/toolOptionSteps.ts
packages/routing/src/tools/toolOptions.ts
packages/routing/src/tools/toolSet.ts
packages/routing/src/tools/toolShortcuts.ts
packages/routing/src/tools/toolsScope.tsx
packages/routing/src/tools/tuneToolOptions.ts
packages/routing/src/tools/types.ts
packages/routing/src/tools/useModeDefaultTool.ts
packages/routing/src/tools/useToolLifecycle.ts
packages/routing/src/tools/useToolOptionValues.ts
packages/routing/src/tools/useToolShortcuts.ts
packages/routing/src/tools/useTools.ts
packages/routing/src/tools/wheelSteps.ts

<!-- done: 7 findings, files read: 14 -->
