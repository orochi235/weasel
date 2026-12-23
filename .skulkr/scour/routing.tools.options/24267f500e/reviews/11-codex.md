## Nested numeric options never get their declared step actions
- where: packages/routing/src/tools/toolOptions.ts:182 (toolOptionLeaf)
- scenario: Declare a brush with a nested tip.size number and size: { option: 'tip.size', plus: 1 }. The option reaches the action as tip.size but neither bracket nor Shift-wheel gets a resize binding because leaf lookup searches for a literal top-level key. The step runner also reads the nested params as a flat object if lookup alone is fixed.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptionSteps.ts
- size: function
- cause: flat lookup of a dotted option path
- confidence: sure

## Sibling bounds can depend on schema declaration order
- where: packages/routing/src/tools/toolOptions.ts:270 (toolOptionParams)
- scenario: Declare inner radius capped by middle radius and middle radius capped by outer radius, in that order. With held radii 30, 20 and 10, one pass returns 20, 10 and 10, leaving inner greater than middle. Reversing the declaration order produces 10, 10 and 10 for the same held settings.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: single in-place pass through dependent bounds
- confidence: sure

## Two canvases following the same mode can restore the mode’s own tool
- where: packages/routing/src/tools/useModeDefaultTool.ts:64 (useModeDefaultTool)
- scenario: Mount two canvases with the same active-tool scope and mode registry, both offering Select and Anchors. From Select, enter a mode with Anchors as the default. The first subscriber captures Select and synchronously sets Anchors. The second subscriber sees Anchors and captures it as its restore target. On leaving for a mode with no default, the first subscriber restores Select and the second sets Anchors again.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/useTools.ts
- size: design
- cause: per-canvas restoration records for a shared active slot
- confidence: sure

## Mouse wheel notches can resize by multiple steps
- where: packages/routing/src/tools/toolOptionSteps.ts:113 (wheelSizeAction)
- scenario: A line-mode mouse wheel sends three lines per notch, which the dispatcher normalizes to 96 pixels and passes with deltaMode 1. Send three same-direction Shift-wheel notches within one burst. They produce one, one and two size steps. The wheel helper promises one step per mouse notch, but the size action discards the original wheel unit and applies the trackpad travel threshold to those notches.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/wheelSteps.ts
- size: function
- cause: discrete wheel deltas interpreted as continuous travel
- confidence: sure

## Replaying a bounded value can retain a different hidden value
- where: packages/routing/src/tools/toolOptions.ts:304 (writeParams)
- scenario: A tool holds size 20 and a sibling cap of 10, so its last-operation panel reads size 10. A replay supplies size 10 and cap 30 together. The writer skips size 10 because it equals the old clamped display value and stores cap 30, exposing size 20 on the next run even though the replay supplied 10.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: comparing incoming values against the previous bounds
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
<!-- done: 5 findings, files read: 14 -->
