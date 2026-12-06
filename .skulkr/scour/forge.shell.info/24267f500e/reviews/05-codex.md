## Dependent globals can be selected in the menu but immediately revert
- where: packages/forge/src/shell/globalsMenu.tsx:24 (globalsMenu)
- scenario: Global A has a stored value that another setting currently hides, so A falls back to its enabled neighbor. Global B offers an option only when A has that neighbor's value. The menu offers B's option because it sees A's fallback. Selecting it persists the value, but labGlobals evaluates B against A's original stored value and falls back, leaving the selection ineffective.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/globals.ts, packages/forge/src/shell/GlobalsToolbar.tsx
- size: design
- cause: display and resolution evaluate shows against different snapshots
- confidence: sure

## A global can stay on an unavailable value even though it offers App
- where: packages/forge/src/shell/globals.ts:121 (labGlobals)
- scenario: A global follows the app and has a single explicit option. After the user selects it, a change to another global hides it. The control still offers App, but the story keeps receiving the hidden value because labGlobals returns it when no explicit option remains enabled.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/globals.ts
- size: line
- cause: empty fallback ignores the available App option
- confidence: sure

## Config reuse can discard a change between undefined-valued keys
- where: packages/forge/src/shell/globals.ts:148 (storyConfig)
- scenario: Change a trial config from { left: undefined, $globals: pins } to { right: undefined, $globals: pins }. The key counts match and getOwn returns undefined for the absent right key in the previous config, so the story retains left and never receives right. A story using Object.hasOwn to distinguish these cases observes stale config.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/globals.ts
- size: line
- cause: equality conflates missing and own undefined-valued keys
- confidence: sure

## Host identifiers containing quotation marks break scoped CSS
- where: packages/forge/src/shell/hostConditions.ts:9 (scopeOf)
- scenario: Mount a TrialHost copy whose public string id contains a double quote. The attribute receives that literal string, but the generated selector embeds it unescaped. Globals CSS under the selector fails to match, and selector-based override creation receives invalid CSS.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/hostConditions.ts
- size: line
- cause: raw interpolation into a CSS attribute selector
- confidence: sure

## A failing globals callback leaves its stylesheet behind
- where: packages/forge/src/shell/hostConditions.ts:14 (applyGlobalsTo)
- scenario: A setup's applyGlobals callback calls target.style and then throws while processing another condition. The target has already appended a style element. The layout effect never receives its disposer, so even removal of the failed host leaves the style in the document head.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/hostConditions.ts
- size: function
- cause: cleanup is handed off only after the user callback succeeds
- confidence: sure

## Get Info shows the default after a user clears a numeric argument
- where: packages/forge/src/shell/info/dossier.ts:75 (storyDossier)
- scenario: A story declares f.number(4).clearable(). Clearing the field writes an own undefined value, but Get Info shows 4 in both the Value and Default columns. Value should show the unset state while Default remains 4.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/info/dossier.ts
- size: line
- cause: missing config path and explicitly cleared value share the fallback
- confidence: sure

## Get Info crashes on object arguments containing bigints or cycles
- where: packages/forge/src/shell/info/StoryDossier.tsx:10 (printed)
- scenario: An in-document story has a value argument containing a bigint, such as { count: 1n }. Its config supports the value, but opening Get Info calls JSON.stringify on it and throws during render. A circular object produces the same failure.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/info/StoryDossier.tsx
- size: function
- cause: argument formatter assumes all objects are JSON-serializable
- confidence: sure

## Adding global pins drops the story schema's external settings and admitted selectors
- where: packages/forge/src/shell/globals.ts:165 (withGlobals)
- scenario: An in-document story uses a config schema with a condition against an external setting declared through f.schema's over option. Enabling any workshop global rebuilds the schema from nodes alone, so the condition's target is lost and resolution can reject the schema. A schema that uses admits for an external selector loses that declaration through the same rebuild.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/globals.ts
- size: function
- cause: schema reconstructed from nodes without schema-level metadata
- confidence: sure

## Editing a secondary story file can strand its component index in loading
- where: packages/forge/src/shell/instrumentCache.ts:65 (buildEntry)
- scenario: Open a component index whose stories span two files. While the initial index load is waiting on both imports, edit the secondary file. Reload invalidates that file's import, so the old bundle load discards its result. The still-pending index instrument only reads the generation of its primary file. It is reused and its loading effect never requests a fresh bundle.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: pending index generation tracks only its primary file
- confidence: sure

## An issue draft can be submitted with the wrong trial's reproduction
- where: packages/forge/src/shell/issues/IssuesPanel.tsx:115 (IssuesPanel)
- scenario: Open two trials of the same story with different settings. Start a report on the first, then focus the second before submitting. The panel remains mounted because its parent keys it by story id. The draft survives, and submission builds the reproduction link from the second trial's config.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/issues/issuesSection.tsx, packages/forge/src/shell/issues/TrackedIssues.tsx
- size: function
- cause: report session has no originating trial identity
- confidence: sure

## One malformed issue date breaks the entire Issues panel
- where: packages/forge/src/shell/issues/IssuesPanel.tsx:49 (IssueList)
- scenario: The tracker returns a result with an empty or unparseable createdAt string. The endpoint's runtime check accepts any string and relays it as opened. Intl.DateTimeFormat.format throws for the resulting invalid Date, taking down the list and report form instead of omitting that timestamp.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/issues/IssuesPanel.tsx
- size: function
- cause: unchecked date passed to the formatter
- confidence: sure

## Obsolete trial pins continue to override a valid lab value
- where: packages/forge/src/shell/globals.ts:133 (effectiveGlobals)
- scenario: Save a trial with its font pinned to a value that the workshop later removes. The lab falls back to a current font, but the saved trial still passes the obsolete value to its story. The pin control has no corresponding option. The trial should follow the lab when its stored pin no longer names an available choice.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/TrialHost.tsx, packages/forge/src/shell/frameLink.ts, packages/forge/src/shell/issues/TrackedIssues.tsx
- size: design
- cause: overlay validates the global's key but ignores the pin's value
- confidence: sure

## Replacing a story's source under the same ID keeps rendering the old story
- where: packages/forge/src/shell/instrumentCache.ts:63 (buildEntry)
- scenario: With in-document loading enabled, load a story, then update the index so its same stable ID points to a different file. The entry key changes and buildEntry rebuilds, but it still takes the loaded object from the ID-only entry in states.loaded. It builds a loaded instrument around the old module instead of the pending instrument that would request the new source.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/useStoryRegistry.ts, packages/forge/src/shell/storyLoads.ts
- size: design
- cause: loaded inputs do not track the source entry they were loaded from
- confidence: sure

## Get Info includes arguments from currently hidden controls
- where: packages/forge/src/shell/info/dossier.ts:45 (leaves)
- scenario: Put an argument under a group whose showIf condition is false for the selected trial. The control panel hides the group, but Get Info's visible-leaf walk recurses into it and prints the argument and its value. A leaf with its own false showIf is also included.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/info/dossier.ts
- size: function
- cause: the leaf walk checks only the static hidden flag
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
packages/forge/src/shell/issues/IssuesPanel.tsx
<!-- done: 14 findings, files read: 11 -->
