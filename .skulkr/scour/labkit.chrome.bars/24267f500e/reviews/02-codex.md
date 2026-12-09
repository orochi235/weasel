## Region renderers display custom contributions addressed to other regions
- where: packages/labkit/src/chrome/regions/ToolbarRegion.tsx:51 (renderEntry), packages/labkit/src/chrome/regions/StatusRegion.tsx:38 (StatusRegion), packages/labkit/src/chrome/regions/TitleBarRegion.tsx:22 (renderEntry), packages/labkit/src/chrome/regions/ViewportRegion.tsx:31 (ViewportRegion)
- scenario: Pass one mixed TrialContribution array to the exported region components, with a status contribution that renders a live counter and a toolbar command. The counter renders in the toolbar, viewport and title bar as well as the status bar. A foreign contribution sharing a group can also move local items to the end. Each region should only use the contributions addressed to it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: region matching happens after grouping and only applies to item contributions
- confidence: sure

## Start-marked entries can render behind unmarked entries
- where: packages/labkit/src/chrome/regions/groupsOf.ts:43 (groupsOf)
- scenario: Declare a start-marked toolbar action in group tools, a second start-marked action with no group, and an ordinary action in group tools. After merge puts both start entries first, grouping pulls the ordinary tools member in front of the second start entry, despite ContributionBase.start promising precedence over every unmarked entry. A start-only action in a group with an end member likewise moves behind ordinary near-end groups.
- evidence: read
- severity: low
- fix: packages/labkit/src/chrome/types.ts, packages/labkit/src/chrome/merge.ts
- size: design
- cause: the documented start precedence can conflict with group contiguity and end placement
- confidence: sure

## Icon-only toolbar menus omit their label tooltip
- where: packages/labkit/src/chrome/regions/ToolbarRegion.tsx:42 (renderMenu)
- scenario: Add a toolbar menu with an icon, a label of Export formats, and no keyboard shortcut. The trigger hides its text label, and hovering or keyboard-focusing the glyph never shows Export formats. The hidden text label should be available as a tooltip, as it is for an icon-only toolbar command.
- evidence: read
- severity: low
- fix:
- size: line
- cause: MenuButton only synthesizes a tooltip from the accessible label when a shortcut is present
- confidence: sure

## A conditional readout renders a blank cell and separator when it returns null
- where: packages/labkit/src/chrome/regions/StatusRegion.tsx:38 (StatusRegion)
- scenario: Put a custom selection readout next to a Zoom readout and have its render callback return null while the selection is empty. StatusRegion still wraps null in Bar.Readout and Bar inserts a separator next to the blank cell. If the conditional readout is the only end entry, it also leaves a spacer. The null readout should disappear from the rendered bar.
- evidence: read
- severity: low
- fix:
- size: function
- cause: spacer and divider layout uses contribution presence instead of the rendered readouts
- confidence: sure

## The viewport cluster stays narrow while its built-in zoom control overflows it
- where: packages/labkit/src/chrome/regions/ViewportRegion.less:22 (viewport control item sizing)
- scenario: Shrink a tile's well to around 100px, for example by dragging its docked sidebar wider. The cluster wraps and the zoom item's wrapper shrinks, but ZoomControl still requires a 64px slider plus its gap and fixed-size percentage field. The control extends outside the cluster and can be clipped at the edge of the well. Its contents need to fit or reflow when the cluster narrows.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ZoomControl/ZoomControl.module.css
- size: function
- cause: min-width zero on the wrapper leaves the child slider and number field's combined minimum intact
- confidence: likely

## Copy settings includes lab values unrelated to the trial
- where: packages/labkit/src/chrome/trialActions.tsx:28 (settingsJson)
- scenario: Give Lab an over store containing settings for two preference schemas. A trial drawn over one schema exports the other schema's values too, because settingsConfig merges every key of the shared over store into the JSON. The copied JSON should contain the trial's settings and the applicable shared values.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: settings serialization reuses a lookup record that is deliberately populated with the whole over store
- confidence: sure

## Copy settings drops an unresolved auto field that the panel displays at its default
- where: packages/labkit/src/chrome/trialActions.tsx:26 (settingsJson)
- scenario: Declare a number with a default of 12 and a bare auto declaration, leave it unpinned, and copy settings before the instrument reports. The Settings panel reads 12 through createLabConfigSource's prefValueOrDefault fallback. ResolveAutoConfig removes the unresolved path and JSON.stringify omits it entirely. The copy action promises the values shown in Settings, so it should include the displayed fallback in this state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: export serializes resolved runtime config without applying the panel's per-leaf value fallback
- confidence: sure

## Copy settings silently fails when clipboard access is unavailable
- where: packages/labkit/src/chrome/trialActions.tsx:86 (trialActions)
- scenario: Open a lab served over plain HTTP on a LAN host and click Copy settings as JSON. copyText returns false and the action discards it, so the clipboard still contains its previous contents and the user receives no failure feedback. The action should report that the copy failed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the action discards the clipboard result
- confidence: sure

## Files read

packages/labkit/src/chrome/regions/StatusRegion.tsx
packages/labkit/src/chrome/regions/TitleBarRegion.tsx
packages/labkit/src/chrome/regions/ToolbarRegion.tsx
packages/labkit/src/chrome/regions/ViewportRegion.less
packages/labkit/src/chrome/regions/ViewportRegion.tsx
packages/labkit/src/chrome/regions/groupsOf.ts
packages/labkit/src/chrome/trialActions.tsx
packages/labkit/src/chrome/types.ts
<!-- done: 8 findings, files read: 8 -->
