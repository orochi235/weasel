## Nested numeric options cannot get step actions
- where: packages/routing/src/tools/toolOptions.ts:182 (toolOptionLeaf)
- scenario: Declare a numeric tip.size in a prefs group and size: { option: 'tip.size', plus: 1 }. The action params and store support this path, but step registration looks for a literal top-level key, so brackets and Shift+wheel have no step action.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptionSteps.ts
- size: function
- cause: flat leaf and current-value lookups
- confidence: sure

## Setting a nested option default silently keeps the old default
- where: packages/routing/src/tools/toolOptions.ts:138 (withToolOptionDefault)
- scenario: Pass 'tip.size' and 12 to override a declared nested size default of 8. The helper keeps 8 because the lookup is flat. Even with a path-aware lookup, the returned schema would add a literal 'tip.size' to the root instead of updating tip.children.size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flat schema lookup and update
- confidence: sure

## Explicitly clearing a tool option restores its default
- where: packages/routing/src/tools/toolOptions.ts:275 (toolOptionParams)
- scenario: Define a clearable enum defaulting to 'solid', pick 'dashed', then clear it in the last-operation panel. The write records undefined, but the read treats that like a missing key and returns 'solid'. Prefs explicitly pins a cleared leaf empty to distinguish it from its default.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/toolOptionPrefs.ts
- size: design
- cause: explicit absence and missing entries collapse to the same value
- confidence: sure

## Dependent numeric bounds change with schema field order
- where: packages/routing/src/tools/toolOptions.ts:278 (toolOptionParams)
- scenario: Store width 60, tip size 40 and inner size 30. Set tip.maxAt to width / 3 and inner.maxAt to tip. With inner declared before tip, inner stays 30 while tip reads 20, violating its cap. Declaring tip first gives inner 20.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one in-place pass over dependencies
- confidence: sure

## Hotkey status attributes a shared hold to both canvases
- where: packages/routing/src/tools/useTools.ts:215 (useTools)
- scenario: Two useTools instances sharing an active-tool provider both register the Hand tool. Call engageHotkey('hand') on the first instance. The second also reports hotkeyEngaged as 'hand', although the API says a hold made through another canvas does not count.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/activeToolContext.tsx
- size: design
- cause: filters by tool id without tracking the hold's origin
- confidence: sure

## Two canvases sharing option values also share wheel burst state
- where: packages/routing/src/tools/toolOptionSteps.ts:110 (wheelSizeAction)
- scenario: Mount the same brush with the same ToolOptionValues on two canvases. Send a small positive Shift+wheel delta on the first canvas and then on the second within 150 ms. The second canvas's first event is treated as a continuation and its immediate step is lost.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: store identity stands in for canvas identity
- confidence: sure

## Host defaults bypass the choice list for encoded enums
- where: packages/routing/src/tools/toolOptionPrefs.ts:131 (takesUnrepaired)
- scenario: A tool shares an encoded enum with choices 'solid' and 'dashed'. The host supplies 'doted' as its default. The schema builder accepts it because repairPrefValue passes encoded storage through, so the declared check that at least one tool takes the default fails to reject the typo.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: storage repair doubles as host-default validation
- confidence: sure

## Bound step actions reserve a public parameter name implicitly
- where: packages/routing/src/tools/toolOptionSteps.ts:56 (liveFrom)
- scenario: Trigger a brush step action with a parameter preset containing liveTool: 'brush' and no brush active. The enable predicate trusts the preset over the actual slot, allowing an inactive tool's options to change. The tuning supplies liveTool under caller parameters, so the preset also overrides a canvas's explicit routed null.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/tuneToolOptions.ts
- size: design
- cause: routing authority passed as an overridable action parameter
- confidence: sure

## A held operation writes its tool settings into a replacement store
- where: packages/routing/src/tools/tuneToolOptions.ts:47 (tuneToolOptions)
- scenario: Run an insertion with the canvas using document A's tool option store. Keep the canvas and its last-operation panel mounted while replacing toolOptionValues with document B's store. Editing the held run's fill writes to B, even though the tuning captured the originating tool for A's run.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resolves the values store on write instead of binding it with the run
- confidence: sure

## Presentation leaves are passed to the action as option values
- where: packages/routing/src/tools/toolOptions.ts:223 (valueLeavesOf)
- scenario: Add a prefs label named 'tip' to explain a brush's options. A label has default: undefined, so toolOptionParams supplies tip: undefined to the action despite there being no tip setting. The form's presentation key can overwrite a tip parameter from the action's defaults.
- evidence: read
- severity: low
- fix:
- size: line
- cause: detects value leaves by the presence of a default property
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

<!-- done: 10 findings, files read: 14 -->
