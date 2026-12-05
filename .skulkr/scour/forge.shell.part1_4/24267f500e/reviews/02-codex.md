## Dependent globals can apply a value their menu has already hidden
- where: packages/forge/src/shell/globalsMenu.tsx:24 (globalsMenu)
- scenario: Remember an OLED display choice that a preset change now hides, so it falls back to LCD. Add a third global whose HDR option is shown only when the display is OLED. With HDR stored, the story still gets HDR because labGlobals asks shows with the pre-fallback OLED choice, but the menu asks with the post-fallback LCD value and hides the selected HDR row. The resolver and both controls should ask shows with the same pre-fallback values, as GlobalDeclaration specifies.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/globals.ts, packages/forge/src/shell/GlobalsToolbar.tsx
- size: function
- cause: option rendering recomputes visibility from fallback values
- confidence: sure

## An unavailable explicit choice blocks fallback to the available App option
- where: packages/forge/src/shell/globals.ts:121 (labGlobals)
- scenario: A global follows the app and has an explicit override that becomes disabled or hidden, with no other explicit option currently enabled and visible. App remains selectable in labOptions, but labGlobals keeps applying the unavailable override. The lab should use App until the stored explicit choice becomes available again.
- evidence: read
- severity: medium
- size: line
- cause: fallback candidates exclude App
- confidence: sure

## Replacing an undefined-valued config key can deliver the old config
- where: packages/forge/src/shell/globals.ts:148 (storyConfig)
- scenario: With a globals group present, replace a config containing an own optional key a set to undefined with one containing only optional key b set to undefined. The key counts match and getOwn returns undefined for the missing b, so storyConfig returns the old object. The story should receive the new key set, which matters to Object.hasOwn and enumeration.
- evidence: read
- severity: low
- size: line
- cause: equality conflates an absent key with an own undefined value
- confidence: sure

## Replacing the override scope disconnects live CSS edits from the active rule
- where: packages/forge/src/shell/hostConditions.ts:44 (useHostConditions)
- scenario: Replace frame setup with a new cssVarsScope while an inline trial stays mounted. The hook disposes the old Overrides and creates a new one, but TrialHost's registry send callback and CSS watcher captured the disposed instance and their effect dependencies do not include cssVarsScope. A subsequent vars.set writes to the detached style and revises the report through the old override tracker. The live connection should follow the currently attached rule.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/TrialHost.tsx
- size: function
- cause: mutable ref replaces an instance captured by a longer-lived effect
- confidence: sure

## A setup that throws after styling leaves its host rule behind
- where: packages/forge/src/shell/hostConditions.ts:14 (applyGlobalsTo)
- scenario: A consumer's applyGlobals installs CSS via target.style and then throws while applying another part of the theme. The target style is already in document.head, but the effect never receives the cleanup returned below the call. The partially applied CSS should be removed on the error path.
- evidence: read
- severity: low
- size: function
- cause: cleanup registered only after consumer code succeeds
- confidence: sure

## Info displays the default after a clearable arg is cleared
- where: packages/forge/src/shell/info/dossier.ts:75 (storyDossier)
- scenario: Clear a numeric arg declared with f.number(4).clearable(). Labkit writes undefined at the existing config path, but Info shows 4 in both Value and Default. Value should display the cleared state and Default should remain 4.
- evidence: read
- severity: medium
- size: line
- cause: fallback conflates a missing path with an explicit undefined value
- confidence: sure

## Info lists args that the focused trial's schema hides
- where: packages/forge/src/shell/info/dossier.ts:45 (leaves)
- scenario: Open Info on the EffectLab story with look set to rack. Its Router arg's showIf returns false and the trial's controls hide Router. Info still lists it because leaves only tests a leaf's static hidden annotation, and it also descends through groups without checking visibility. The dossier's visible-arg walk should respect the active schema conditions.
- evidence: read
- severity: low
- size: function
- cause: schema walk ignores conditional and inherited visibility
- confidence: sure

## An object-valued arg can crash the Info dialog
- where: packages/forge/src/shell/info/StoryDossier.tsx:10 (printed)
- scenario: Declare a direct-rendered story arg with f.value({ mask: 1n }) to hold a bit mask. Info passes its object default and value to JSON.stringify, which throws on nested bigint, aborting rendering. The dossier should render a representation of the value without failing the dialog.
- evidence: read
- severity: low
- size: function
- cause: unguarded JSON serialization of arbitrary config data
- confidence: sure

## The Info shortcut stops working when an iframe story has focus
- where: packages/forge/src/shell/info/infoItem.ts:11 (infoItem)
- scenario: Focus a button inside an isolated story or a story in an iframe-only workshop and press Command-I or Control-I. The key event stays in the story document and the lab's shortcut handler never sees it. The shortcut is documented as available outside text fields, which includes this focused button.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/FrameController.tsx, packages/forge/src/protocol/messages.ts, packages/forge/src/shell/frameLink.ts
- size: design
- cause: shortcut registration reaches only the lab document
- confidence: sure

## Adding globals discards schema options and custom defaults
- where: packages/forge/src/shell/globals.ts:165 (withGlobals)
- scenario: Open a native inline story with an f.schema built over shared prefs, with an alias to one of those prefs. Turning on any workshop global rebuilds the story schema from nodes alone and drops over, so the alias loses its source. The same rebuild drops admitted selectors and replaces a custom ConfigSchema.defaults implementation. Appending a pin group should preserve the existing schema's settings and starting config.
- evidence: read
- severity: medium
- size: function
- cause: rebuilding a schema from its nodes discards the rest of its contract
- confidence: sure

## A copy ID containing a quote breaks its scoped styling
- where: packages/forge/src/shell/hostConditions.ts:9 (scopeOf)
- scenario: Render the exported TrialHost with a copy ID derived from a label such as Designer's "Dark". The DOM attribute holds the given string, but the interpolated quote ends the selector's string early, so the override rule and scoped globals CSS fail to match the host. A valid selector should match that literal attribute value.
- evidence: read
- severity: low
- size: line
- cause: host identifiers are interpolated into a CSS string without escaping
- confidence: sure

## Removing a globals setup leaves its direct host mutations in place
- where: packages/forge/src/shell/hostConditions.ts:15 (applyGlobalsTo)
- scenario: An inline story's setup stamps a theme or mode on target.root, as Forge's own applyTrialTheme does. Replace that setup with one that omits applyGlobals while retaining the host. The old stylesheet is removed, but its theme attributes continue to style the story. Cleaning up an application should also release host changes owned by that application.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/FrameController.tsx, packages/forge/src/frame/globalsTarget.ts, apps/forge/forge.frame.tsx
- size: design
- cause: applyGlobals has no lifecycle cleanup for changes made to target.root
- confidence: sure

## Moving a story to a new file can leave the old implementation running
- where: packages/forge/src/shell/instrumentCache.ts:63 (buildEntry)
- scenario: With a story loaded inline, update the index and importers so the same story ID points to a renamed file. The entry key changes, but the loaded map is looked up by ID alone and is only pruned when the ID set changes. The rebuilt document instrument still renders the old loaded story and never mounts the pending loader for the new file.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts, packages/forge/src/shell/useStoryRegistry.ts
- size: design
- cause: loaded data is reused without validating its source file
- confidence: sure

## Info can show no args before an isolated story reports its schema
- where: packages/forge/src/shell/instrumentCache.ts:91 (buildEntry)
- scenario: Open an inline story whose file also contains an isolated story with args. The shared loader records both as loaded. Then open the isolated story and click Info before its frame reports ready. The instrument correctly takes the iframe branch and still has the provisional schema, but isReady returns true from the inline load, so Info presents the empty provisional schema as a story with no args.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/useStoryRegistry.ts
- size: function
- cause: readiness does not use the same rendering-path test as instrument construction
- confidence: sure

## Switching between trials of the same story silently retargets an issue draft
- where: packages/forge/src/shell/issues/IssuesPanel.tsx:114 (IssuesPanel)
- scenario: Open two trials of one story with different configs, write an issue against the first, and focus the second while the form is open. The surrounding Issues section keys the panel by story ID, so the draft survives, but TrackedIssues reads the second trial on submit and links to its config. The draft should stay bound to the trial it describes or reset when its target changes.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/issues/issuesSection.tsx, packages/forge/src/shell/issues/TrackedIssues.tsx
- size: function
- cause: report state is scoped to the story ID while its submission target follows trial focus
- confidence: sure

## The report form asks isolated-story users to use unavailable mark tools
- where: packages/forge/src/shell/issues/IssuesPanel.tsx:84 (ReportForm)
- scenario: Start a report on an isolated story. Its frame instrument has no annotations capability, so holding Marks cannot make the mark rail available. The form still tells the reporter to draw on the trial with that rail. The instructions should match what the focused trial supports.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/issues/issuesSection.tsx, packages/forge/src/shell/issues/TrackedIssues.tsx
- size: function
- cause: report instructions assume all instruments support annotations
- confidence: sure

## A malformed date takes down the issue list and report form
- where: packages/forge/src/shell/issues/IssuesPanel.tsx:49 (IssueList)
- scenario: The dev endpoint forwards an issue whose createdAt is an empty string, which passes its string-only validation. Intl.DateTimeFormat.format receives an invalid Date and throws during render. The panel should keep the issue link and reporting available when its date cannot be displayed.
- evidence: read
- severity: low
- size: line
- cause: date formatting assumes a valid timestamp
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

<!-- done: 17 findings, files read: 11 -->
