## Whole-config writes can introduce Forge-owned keys
- where: packages/forge/src/shell/globals.ts:204 (writeStoryConfig)
- scenario: Run the reset handler from StoryTrial.test.tsx on a trial opened without global declarations, so its current config has no reserved keys. Its root write includes $globals and passes through untouched. Forge should strip the reserved key even when there is no previous pin to restore.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: filtering incoming reserved keys depends on existing reserved keys
- confidence: sure

## A global can keep a disabled value while every enabled option is hidden
- where: packages/forge/src/shell/globals.ts:150 (settledValue)
- scenario: Declare a non-following global with a disabled legacy option, and hide its replacement using shows until another global enables support. A saved legacy choice remains the effective story value while support is off, although the lab cannot choose that option. The same configuration passes checkShellConfig because it has a statically enabled replacement.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/checkShellConfig.ts
- size: design
- cause: no fallback defined for an empty runtime choice set
- confidence: sure

## A late globals style write can recreate a disposed host stylesheet
- where: packages/forge/src/shell/hostConditions.ts:29 (applyScopedGlobals)
- scenario: A setup starts a font or theme load and retains the documented late style callback. Change the globals or close the trial before the load completes. The old callback can append a fresh sheet after its cleanup already ran, leaving it in the document. On a globals change the old rule still matches the host and can override its current styling.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/globalsTarget.ts
- size: function
- cause: disposed targets still accept style writes
- confidence: sure

## Get Info prints every ArrayBuffer and DataView as an empty object
- where: packages/forge/src/shell/info/StoryDossier.tsx:50 (written)
- scenario: Use a binary arg with a default buffer and a current buffer containing different bytes, or DataViews over those buffers. Forge explicitly accepts these arg values in csf/portSafe.test.ts and protocol/messages.test.ts. Both cells print {} because neither value has enumerable own entries. The dossier should show enough of the values to distinguish them.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: binary values fall through to enumerable object entries
- confidence: sure

## Dependent option fallback can stop one step before an available choice
- where: packages/forge/src/shell/globals.ts:133 (labGlobals)
- scenario: A six-tier global defaults to tier 1 and its shows predicate offers the next tier as each current tier becomes unavailable, with tier 6 continuing to offer itself. The first two passes leave tier 2 because they retry the original offer, and the next two leave tier 4. Stories receive tier 4 while the controls only offer tier 5, even though following the fallback reaches a stable tier 6.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: pass cap scales with declarations rather than states visited
- confidence: sure

## An explicit CSS override scope also changes content outside that scope
- where: packages/forge/src/shell/hostConditions.ts:67 (useHostConditions)
- scenario: Set cssVarsScope to .inner and persist an override for a token used by both .inner and a sibling. The inline host writes the override onto the host as well as .inner, so the sibling inherits it. The isolated capture writes it only onto .inner. The same story and override therefore render differently between the workshop host and an isolated capture.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: unconditional host rule added to an explicit selector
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
<!-- done: 6 findings, files read: 9 -->
