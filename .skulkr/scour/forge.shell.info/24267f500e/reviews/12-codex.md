## Whole-config story writes can introduce Forge-owned keys
- where: packages/forge/src/shell/globals.ts:204 (writeStoryConfig)
- scenario: The Counter story in packages/forge/src/shell/StoryTrial.test.tsx writes setConfig('', { label: 'fresh', $globals: { mode: 'dark' } }). Run that write with a trial config that has no Forge-owned keys and the callback forwards the supplied pin. The same trial rejects setConfig('$globals.mode', 'dark'). A whole-config write should also leave the trial's pins alone.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/globals.ts
- size: function
- cause: whole-object replacements bypass filtering when no reserved entries are held
- confidence: sure

## Global fallback can stop short of a stable set of offered options
- where: packages/forge/src/shell/globals.ts:133 (labGlobals)
- scenario: Declare two globals for paired compatibility levels, with enabled options '0' through '8' and stored values both '0'. The first only shows level min(second + 1, 8), and the second only shows the first's level. Each pass advances both one step, regardless of whether it starts from the stored or current values. The two three-pass loops return level '6' for both even though the first control only shows '7' at those values. Both controls can settle at '8'.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/globals.ts
- size: function
- cause: pass cap depends on declaration count rather than repeated states
- confidence: sure

## Get Info prints buffer and data-view args as empty objects
- where: packages/forge/src/shell/info/StoryDossier.tsx:50 (written)
- scenario: A CSF arg supplies an ArrayBuffer or DataView, both supported by packages/forge/src/csf/portSafe.test.ts, and its value differs from its default in bytes or view length. Get Info writes '{}' for both cells because neither object has enumerable entries. The dossier should show the type and data that differ.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/info/StoryDossier.tsx
- size: function
- cause: buffer-backed objects fall through to enumerable-property formatting
- confidence: sure

## A cycle hides unrelated arg contents in Get Info
- where: packages/forge/src/shell/info/StoryDossier.tsx:67 (printed)
- scenario: Combine the self-referencing object and RegExp supported by packages/forge/src/shell/info/StoryDossier.test.tsx in an arg such as { pattern: /cat/g, ... } with self pointing back to the arg. The back-reference throws the entire formatter into stableStringify, which writes pattern as '{}'. A cycle marker should replace the back-reference while the rest of the value keeps its readable formatting.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/info/StoryDossier.tsx
- size: function
- cause: a back-reference switches formatters for the whole argument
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

<!-- done: 4 findings, files read: 9 -->
