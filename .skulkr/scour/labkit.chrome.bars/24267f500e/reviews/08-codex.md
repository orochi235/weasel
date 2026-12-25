## A viewport control that renders null leaves an empty floating toolbar
- where: packages/labkit/src/chrome/regions/ViewportRegion.tsx:28 (ViewportRegion)
- scenario: An instrument declares a viewport render callback that returns null while its camera is unavailable. With that contribution alone, the region still mounts a padded, bordered View toolbar and an empty span over the instrument. The overlay should disappear while none of its controls draw.
- evidence: read
- severity: low
- size: function
- cause: region presence checked before rendering entries
- confidence: sure

## A true status render result draws an empty readout
- where: packages/labkit/src/chrome/regions/StatusRegion.tsx:51 (cellOf)
- scenario: A status render callback uses `suppressReadout || <Readout />` to hide the readout while loading. When suppression is true, React renders no content, but StatusRegion still creates a readout and may insert its end spacer or mount the entire status bar. Empty render results should leave no cell.
- evidence: read
- severity: low
- size: line
- cause: only one boolean value treated as empty
- confidence: sure

## Empty toolbar contributions still consume group space
- where: packages/labkit/src/chrome/regions/ToolbarRegion.tsx:114 (ToolbarRegion)
- scenario: A trial declares a conditional render contribution in its own named toolbar group. When its callback returns null, the region still renders the group and its empty span, taking up group spacing beside real buttons. If it is the only contribution, an empty framed toolbar remains. A group with nothing to draw should leave no group or bar.
- evidence: read
- severity: low
- size: function
- cause: groups rendered from declarations before empty results are removed
- confidence: sure

## A hidden title-bar contribution leaves a gap on the drag surface
- where: packages/labkit/src/chrome/regions/TitleBarRegion.tsx:22 (renderEntry)
- scenario: A title-bar action's render callback returns null when unavailable. Its empty span remains a flex item between action buttons, adding an extra gap. If it is the only leading contribution, the empty leading region still takes up a title-bar gap. A callback that draws nothing should leave no flex item.
- evidence: read
- severity: low
- size: function
- cause: unconditional wrapper around a render result
- confidence: sure

## A section marked non-undockable can still be torn out through the chrome context
- where: packages/labkit/src/chrome/regions/docked.ts:6 (canUndock, isDocked)
- scenario: An instrument declares a sidebar section with undockable false because it depends on the trial pane, then a contributed toolbar command calls the documented ctx.undockPanel for that id. The sidebar removes the section and TrialChrome publishes it as an available workspace panel. The same behavior occurs when a saved torn-out section becomes non-undockable in a later instrument version. The section should stay in the sidebar.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/sectionBodies.tsx, packages/labkit/src/trial/useTrialChromeContext.ts
- size: function
- cause: docking predicates ignore the section's undockable flag
- confidence: sure

## Copy settings resolves auto fields against a different input from the Settings panel
- where: packages/labkit/src/chrome/trialActions.tsx:51 (settingsJson)
- scenario: A schema drawn over lab preferences declares an auto gap resolver that reads a lab preference such as c.view?.grid to choose its gap, with no instrument report. ControlPanel runs the resolver after settingsConfig has merged the lab values, so it shows the gap for the current preference. Copy settings runs the resolver on the raw trial config first, so it copies the fallback gap beside the very preference value that would select a different gap in the panel.
- evidence: read
- severity: medium
- size: function
- cause: lab values merged after auto resolution
- confidence: sure

## Files read

packages/labkit/src/chrome/regions/StatusRegion.tsx
packages/labkit/src/chrome/regions/TitleBarRegion.tsx
packages/labkit/src/chrome/regions/ToolbarRegion.tsx
packages/labkit/src/chrome/regions/ViewportRegion.less
packages/labkit/src/chrome/regions/ViewportRegion.tsx
packages/labkit/src/chrome/regions/docked.ts
packages/labkit/src/chrome/regions/groupsOf.ts
packages/labkit/src/chrome/trialActions.tsx
packages/labkit/src/chrome/types.ts

<!-- done: 6 findings, files read: 9 -->
