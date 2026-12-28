## A whole-config story write can create Forge-owned fields
- where: packages/forge/src/shell/globals.ts:204 (writeStoryConfig)
- scenario: Use the reset button from StoryTrial.test.tsx with an older trial whose config is { label: 'clicks' } and has no $globals group. Its setConfig('', { label: 'fresh', $globals: { mode: 'dark' } }) creates a Dark pin. The frame and local story setters both use this helper, whose direct-path guard rejects the same pin written by its dotted path. The replacement should strip Forge keys even when there are none to preserve.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/globals.ts
- size: function
- cause: replacement filtering depends on preexisting reserved fields
- confidence: sure

## A delayed globals style write can recreate a disposed stylesheet
- where: packages/forge/src/shell/hostConditions.ts:25 (applyScopedGlobals)
- scenario: A frame setup starts loading theme CSS and keeps target.style to apply the result. Change the trial's globals or close it before the load finishes. useHostConditions disposes the old target, but its retained style method can append a new sheet after disposal. On a globals change the stale CSS can override the new theme on the same host, and nothing owns the recreated sheet for later teardown.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/globalsTarget.ts
- size: function
- cause: disposed target remains writable
- confidence: sure

## Get Info prints binary buffers and views as empty objects
- where: packages/forge/src/shell/info/StoryDossier.tsx:50 (written)
- scenario: Open Get Info for a value arg holding a DataView over bytes 1 and 2 or an ArrayBuffer containing those bytes. Both are accepted as story values by the CSF transport, which tests these built-ins in portSafe.test.ts. The formatter reaches Object.entries, which is empty for both, so different byte sequences and even different lengths all display as {}.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/info/StoryDossier.tsx
- size: function
- cause: binary built-ins fall through to enumerable-property formatting
- confidence: sure

## Get Info drops its exit transition when focus moves to a trial without an index entry
- where: packages/forge/src/shell/info/StoryInfoDialog.tsx:51 (StoryInfoDialog)
- scenario: Open Get Info on an indexed story, then change the focused trial to an invalid route's missing-story instrument while the dialog is open. The render that requests onOpenChange(false) returns null immediately, unmounting the open dialog. The next render can only mount a fresh closed dialog, so the retained dossier never animates out.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/info/StoryInfoDialog.tsx
- size: line
- cause: retained dossier is withheld during the forced close
- confidence: sure

## An ordinary Lab option cannot be pinned
- where: packages/forge/src/shell/globals.ts:170 (effectiveGlobals)
- scenario: A color-space declaration offers sRGB and CIELAB, with option values srgb and lab. The toolbar and Globals menu can select lab. The trial's pin enum then contains both the synthetic Lab row and the author's CIELAB row with the same value, and effectiveGlobals interprets either as following the workshop. Selecting CIELAB in the trial cannot keep it there when the workshop switches to sRGB.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/globals.ts
- size: design
- cause: follow-lab sentinel shares the declared option namespace
- confidence: sure

## A global declared under a nested global disappears from the toolbar
- where: packages/forge/src/shell/globals.ts:31 (GlobalDeclaration)
- scenario: Declare Theme at the top, Contrast under Theme, and Accent under Contrast. The documented under field allows another declaration's key. GlobalsToolbar only creates popovers for top-level declarations and only renders their immediate children, so Accent is reachable through the Globals menu but has no toolbar control or popover.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/GlobalsToolbar.tsx
- size: design
- cause: declared parent relationships are broader than the toolbar traversal
- confidence: sure

## A dotted global key works in the workshop but cannot be pinned in a trial
- where: packages/forge/src/shell/globals.ts:220 (withGlobals)
- scenario: Declare a global named theme.mode. The toolbar and menu use the literal key and effectiveGlobals reads that same literal key in the pins record. The generated leaf has path $globals.theme.mode, which Labkit's config writer splits into three segments. The trial control and the matching deep-link parameter therefore write a nested theme.mode beneath $globals, while the reader still looks for the literal theme.mode entry and leaves the trial following the lab.
- evidence: read
- severity: medium
- fix: packages/forge/src/route/url.ts
- size: design
- cause: arbitrary declaration keys are embedded in unescaped dotted paths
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

<!-- done: 7 findings, files read: 9 -->
