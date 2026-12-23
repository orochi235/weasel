## A rejected map edit stays visible in a controlled editor
- where: packages/ui/src/components/Prefs/MapEditor.tsx:68 (MapEditor)
- scenario: An owner validates breakpoint gaps and refuses to store a negative gap, retaining the previous record. The edited gap remains on screen because the local pairs are written before validation and only reconciled when the record reference changes. A later edit can resend the rejected gap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: optimistic edits treated as authoritative without owner acknowledgement
- confidence: sure

## Reordered copies of map writes discard unfinished entries
- where: packages/ui/src/components/Prefs/MapEditor.tsx:24 (holds)
- scenario: A settings owner keeps keys sorted. With keys medium and small, adding and typing a new key large causes the owner to return large, medium, small. The same entries in a different order count as a replacement, so editing state can jump to another row and any other blank draft is discarded even though the owner accepted the write.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: write acknowledgement compares record insertion order
- confidence: sure

## Disabling the filter field leaves its query active
- where: packages/ui/src/components/Prefs/PrefsForm.tsx:230 (PrefsFormBody)
- scenario: Enter a query matching one setting, then turn off filterable on the mounted form. The input disappears and the form still hides the other settings. With one surviving result there is no Clear filter button.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: filtering ignores the filterable prop
- confidence: sure

## Left and right record hidden fold changes while the rail is filtered
- where: packages/ui/src/components/Prefs/PrefsRail.tsx:80 (PrefsRail)
- scenario: Filter a foldable rail so a parent and its matching page are visible, then press Left on the parent. The branch stays expanded because filtering forces it open, but after clearing the query the branch folds because the key silently recorded an override.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fold controls mutate overrides while expansion is forced
- confidence: sure

## Plain text lists bypass their item’s character limit
- where: packages/ui/src/components/Prefs/ListLeaf.tsx:15 (prefListIsText)
- scenario: Give a list a string item with maxLength 4, then paste five letters into one field. The plain text branch uses ListEditor without the item's limit and passes the longer string to onChange. A textarea item with the same schema limit goes through the normal leaf control. The plain branch also drops the item's placeholder.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ListEditor/ListEditor.tsx, packages/ui/src/components/TokenField/TokenField.tsx
- size: design
- cause: text list specialization omits item control props
- confidence: sure

## The root bar ignores renderers keyed to alias rows
- where: packages/ui/src/components/Prefs/PrefsPane.tsx:226 (PaneBar)
- scenario: Define a number at settings.size and an alias at quickSize, with a quickSize renderer that returns null. In a list, LeafRow finds that renderer using quickSize and hides the row. In a root bar, renderPrefControl looks up settings.size because that is the context's storage path, so a built-in control remains visible.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/renderLeaf.tsx, packages/ui/src/components/Prefs/PrefsRow.tsx
- size: function
- cause: bar renderer lookup uses the target path for an alias
- confidence: sure

## Split members ignore a renderer attached to the alias row
- where: packages/ui/src/components/Prefs/PrefsRow.tsx:211 (LeafRow)
- scenario: Render a scoped number through an alias and give the alias path a renderer for the number in the app's units. The main row uses that renderer. Expanding it gives the members the built-in number control because their context carries the backing path. The member row's group decision likewise uses the backing path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: split members lose the renderer lookup path of the row
- confidence: sure

## The active root rail entry can open an empty page above matching nested pages
- where: packages/ui/src/components/Prefs/RailLayout.tsx:49 (RailLayout)
- scenario: Put a page inside a top-level section in a rail form, with all settings in the nested page. The section creates the root entry, which opens by default. The empty-path guard skips automatic descent and ownOf strips the nested page from the pane, leaving the user on an empty pane despite available settings. Filtering away the section's own leaves can produce the same state.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/schema.ts
- size: function
- cause: empty root path excluded from pass-through navigation
- confidence: sure

## A bare number control ignores bounds derived from the supplied values
- where: packages/ui/src/components/Prefs/PrefControl.tsx:41 (PrefControl)
- scenario: Render a number whose maxAt refers to another setting, pass the containing values with that setting at 10, and attempt to enter 12. PrefsForm resolves the bound with leafAtValues before drawing the same number, while PrefControl passes the unresolved schema directly to the renderer.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: standalone context skips dynamic schema resolution
- confidence: sure

## A null renderer leaves a labeled empty object field row
- where: packages/ui/src/components/Prefs/ObjectLeaf.tsx:61 (ObjectLeaf)
- scenario: Supply a form renderer for stroke.width that returns null when the stroke is off. A top-level leaf with that renderer collapses as documented, but the object field still draws Width, its row spacing and any description around an empty cell.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested object rows are created before checking renderer output
- confidence: sure

## Extra tab attributes can sever the tab’s selection and panel link
- where: packages/ui/src/components/Prefs/GroupTabs.tsx:47 (GroupTabs)
- scenario: A caller supplies id in attrs to label the button from other page content. The resulting Tab registers under that ID, while GroupTabs still controls it using t.id. The tab no longer has the expected selected state or panel association. Supplying id in panelAttrs can independently break the same association.
- evidence: read
- severity: low
- fix:
- size: line
- cause: extra attributes override the semantic tab and panel IDs
- confidence: sure

## Files read

packages/ui/src/components/Prefs/ActionLeaf.stories.tsx
packages/ui/src/components/Prefs/ActionLeaf.tsx
packages/ui/src/components/Prefs/ActionsLeaf.stories.tsx
packages/ui/src/components/Prefs/ActionsLeaf.tsx
packages/ui/src/components/Prefs/BarRootLayout.tsx
packages/ui/src/components/Prefs/GroupTabs.stories.tsx
packages/ui/src/components/Prefs/GroupTabs.tsx
packages/ui/src/components/Prefs/ListLeaf.tsx
packages/ui/src/components/Prefs/MapEditor.module.css
packages/ui/src/components/Prefs/MapEditor.stories.tsx
packages/ui/src/components/Prefs/MapEditor.tsx
packages/ui/src/components/Prefs/NoMatches.tsx
packages/ui/src/components/Prefs/ObjectLeaf.tsx
packages/ui/src/components/Prefs/PrefControl.tsx
packages/ui/src/components/Prefs/PrefKindBadge.module.css
packages/ui/src/components/Prefs/PrefKindBadge.stories.tsx
packages/ui/src/components/Prefs/PrefKindBadge.tsx
packages/ui/src/components/Prefs/PrefLabelLine.stories.tsx
packages/ui/src/components/Prefs/PrefMixed.module.css
packages/ui/src/components/Prefs/PrefMixed.stories.tsx
packages/ui/src/components/Prefs/PrefMixed.tsx
packages/ui/src/components/Prefs/PrefWords.module.css
packages/ui/src/components/Prefs/PrefWords.tsx
packages/ui/src/components/Prefs/Prefs.across.stories.tsx
packages/ui/src/components/Prefs/Prefs.everyKind.stories.tsx
packages/ui/src/components/Prefs/Prefs.heading.stories.tsx
packages/ui/src/components/Prefs/Prefs.kinds.stories.tsx
packages/ui/src/components/Prefs/Prefs.module.css
packages/ui/src/components/Prefs/Prefs.split.stories.tsx
packages/ui/src/components/Prefs/Prefs.stories.module.css
packages/ui/src/components/Prefs/Prefs.stories.tsx
packages/ui/src/components/Prefs/PrefsDialog.tsx
packages/ui/src/components/Prefs/PrefsForm.tsx
packages/ui/src/components/Prefs/PrefsPane.stories.tsx
packages/ui/src/components/Prefs/PrefsPane.tsx
packages/ui/src/components/Prefs/PrefsRail.stories.tsx
packages/ui/src/components/Prefs/PrefsRail.tsx
packages/ui/src/components/Prefs/PrefsRow.tsx
packages/ui/src/components/Prefs/RailLayout.tsx
packages/ui/src/components/Prefs/Split.module.css
packages/ui/src/components/Prefs/SplitRow.tsx

<!-- done: 11 findings, files read: 41 -->
