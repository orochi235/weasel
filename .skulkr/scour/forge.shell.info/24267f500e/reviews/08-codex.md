## Global fallback can stop on a hidden value before reaching a fixed point
- where: packages/forge/src/shell/globals.ts:118 (labGlobals)
- scenario: Declare one global with ordered options A, B, C, D and stored A. Its shows callback offers only B at A, only C at B, and only D at C or D. The two allowed passes return C, even though the toolbar then offers only D and another pass would settle at D.
- evidence: read
- severity: low
- size: function
- cause: pass limit based on declaration count
- confidence: sure

## Get Info evaluates arg visibility against stale auto values
- where: packages/forge/src/shell/info/dossier.ts:97 (storyDossier)
- scenario: A trial stores a false boolean that is unpinned and resolves to true, and a second arg has a showIf requiring that boolean to be true. Labkit's panel checks visibility against the resolved config and shows the second arg. Get Info computes the same resolved value for display but checks visibility against the stored false and omits the row.
- evidence: read
- severity: medium
- size: line
- cause: visibility reads stored config
- confidence: sure

## Get Info displays no kind for inferred args
- where: packages/forge/src/shell/info/dossier.ts:101 (storyDossier)
- scenario: Open Get Info for a story declaring a numeric arg as f.value(3). The trial has a number control because resolveConfigSchema infers its kind. The dossier reads the original node's null kind and prints a dash in the Kind column.
- evidence: read
- severity: low
- size: function
- cause: reads raw nodes after resolving schema
- confidence: sure

## A dotted global key breaks the trial's config schema
- where: packages/forge/src/shell/globals.ts:183 (withGlobals)
- scenario: Declare a global under the key theme.mode. The toolbar and Globals menu accept the key, but the pin schema installs it as a single leaf segment under $globals. Labkit's resolveShape rejects dotted segments and throws when the trial resolves the config schema.
- evidence: read
- severity: medium
- size: design
- cause: global key doubles as unchecked config path segment
- confidence: sure

## A global option named lab cannot be pinned
- where: packages/forge/src/shell/globals.ts:185 (withGlobals)
- scenario: Declare a theme with studio and lab options, with studio selected in the lab toolbar. The trial pin control adds a second option with the same lab value. Choosing the declared lab theme leaves the trial using studio because effectiveGlobals interprets that value as follow-the-lab.
- evidence: read
- severity: low
- size: design
- cause: pin sentinel shares the option value namespace
- confidence: sure

## Files read

packages/forge/src/shell/globals.ts
packages/forge/src/shell/globalsMenu.tsx
packages/forge/src/shell/hostConditions.ts
packages/forge/src/shell/inViewMargin.ts
packages/forge/src/shell/index.ts
packages/forge/src/shell/info/StoryDossier.tsx
packages/forge/src/shell/info/StoryInfoDialog.tsx
packages/forge/src/shell/info/dossier.ts
packages/forge/src/shell/info/infoItem.ts
packages/forge/src/shell/instrumentCache.ts

<!-- done: 5 findings, files read: 10 -->
