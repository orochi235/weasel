## A whole-config reset can write forge-owned keys when the trial does not already hold them
- where: packages/forge/src/shell/globals.ts:204 (writeStoryConfig)
- scenario: Invoke the existing StoryTrial test story’s reset button on a trial with config `{label: 'clicks'}` and no pins yet. Its `setConfig('', {label: 'fresh', $globals: {mode: 'dark'}})` forwards the supplied pin unchanged. Forge-owned keys should be stripped from the replacement even when the trial has none to preserve.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/globals.ts
- size: line
- cause: replacement sanitization depends on existing reserved keys
- confidence: sure

## A dotted global name breaks trial config resolution
- where: packages/forge/src/shell/globals.ts:217 (withGlobals)
- scenario: Declare a global named `theme.mode` with light and dark options. The toolbar and menu can use the literal name, but the generated pin schema inserts it as a single config key. Labkit throws when resolving the trial schema because a config key must be one dotted-path segment. Forge should either accept the name across all three surfaces or reject it at declaration.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/globals.ts
- size: design
- cause: global keys are unrestricted but reused as config path segments
- confidence: sure

## Follow sentinels shadow real options with the same values
- where: packages/forge/src/shell/globals.ts:219 (withGlobals)
- scenario: Declare a color-space global with `srgb` and `lab` options and leave the lab on sRGB. The trial offers both “Lab” and “CIELAB” with the same value, so choosing CIELAB follows sRGB. Likewise, a declaration with `follows` and a literal `app` option treats that option as the chrome setting. A literal option should be distinguishable from following, or the declaration should reject the reserved values.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/globals.ts
- size: design
- cause: follow modes and literal option values share a string representation
- confidence: sure

## A delayed style write can restore a disposed host’s stylesheet
- where: packages/forge/src/shell/hostConditions.ts:25 (applyScopedGlobals)
- scenario: Retain `target.style` as the host-conditions test does. Schedule a stylesheet update, then switch the trial’s globals before the update arrives. The previous target is disposed, but calling its retained writer creates a fresh sheet for the same host selector after the new sheet, so the old styling can win and survives host teardown. A disposed application should no longer accept style writes.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/globalsTarget.ts
- size: function
- cause: disposal removes the stylesheet without retiring the writer
- confidence: sure

## A cyclic arg hides explicitly undefined properties in the dossier
- where: packages/forge/src/shell/info/StoryDossier.tsx:68 (printed)
- scenario: Add an own `selected: undefined` property to the self-referencing object in the dossier test. The dossier shows the cycle marker but omits `selected`, even though its normal formatting preserves explicit undefined values. Opening Get Info cannot distinguish an explicit undefined setting from an absent key in this object.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/info/StoryDossier.tsx
- size: function
- cause: a cycle switches the entire value to a serializer that drops undefined object members
- confidence: sure

## Files read

packages/forge/src/shell/globals.ts
packages/forge/src/shell/globalsMenu.tsx
packages/forge/src/shell/highlightHold.ts
packages/forge/src/shell/hostConditions.ts
packages/forge/src/shell/hostReveal.ts
packages/forge/src/shell/inViewMargin.ts
packages/forge/src/shell/index.ts
packages/forge/src/shell/info/StoryDossier.tsx
packages/forge/src/shell/info/StoryInfoDialog.tsx

<!-- done: 5 findings, files read: 9 -->
