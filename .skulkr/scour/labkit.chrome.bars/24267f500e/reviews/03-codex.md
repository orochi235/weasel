## Region render callbacks run even when their contribution targets another region
- where: packages/labkit/src/chrome/regions/ToolbarRegion.tsx:51 (renderEntry)
- scenario: Pass a combined contribution list containing a sidebar render callback and a toolbar command to the exported ToolbarRegion. The sidebar callback runs and its content appears in the toolbar, although the toolbar is configured to lay out only toolbar contributions. StatusRegion, TitleBarRegion and ViewportRegion also take the custom render branch before checking the region. Wrong-region entries can additionally affect grouping or leave empty chrome even when they have no callback.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/regions/StatusRegion.tsx, packages/labkit/src/chrome/regions/TitleBarRegion.tsx, packages/labkit/src/chrome/regions/ViewportRegion.tsx
- size: function
- cause: region filtering happens after grouping and after the render branch
- confidence: sure

## Icon-only toolbar menus lose their label tooltip unless a shortcut is supplied
- where: packages/labkit/src/chrome/regions/ToolbarRegion.tsx:28 (renderMenu)
- scenario: Declare a menu with an icon, label "Export", and no shortcut or showLabel. The trigger renders only the glyph and caret. Its accessible name is Export, but hovering never shows the label that ToolbarMenuItem promises in the tooltip. MenuButton's tooltip helper uses aria-label to name a shortcut tooltip and does not create a label-only tooltip from it.
- evidence: read
- severity: medium
- size: line
- cause: missing tooltip fallback for hidden label
- confidence: sure

## Multiple end groups spread across the toolbar instead of clustering at its far end
- where: packages/labkit/src/chrome/regions/ToolbarRegion.tsx:96 (ToolbarRegion)
- scenario: With spare width, show a normal command, the built-in snapshot load group, and a separate custom group marked end. Bar inserts a flex-growing spacer before each end group, so the snapshot group sits partway across the bar with another large gap after it. Both end groups should sit together at the far end, as StatusRegion does using a single spacer.
- evidence: read
- severity: medium
- size: function
- cause: every end group asks Bar for a spacer
- confidence: sure

## The default zoom control still overflows narrow content wells
- where: packages/labkit/src/chrome/regions/ViewportRegion.less:22 (.lk-viewport-controls__item)
- scenario: Shrink a trial's content well to 100px, for example by resizing a tile beside its docked sidebar. The viewport cluster is capped below 100px and its zoom wrapper can shrink, but ZoomControl still needs a slider of at least 64px plus a nonshrinking 6ch number field and a gap. The inner controls run past the cluster and can leave the well, rather than remaining usable inside it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ZoomControl/ZoomControl.module.css
- size: function
- cause: the wrapper shrinks while its child controls retain a combined width floor
- confidence: likely

## Copied settings can disagree with the Settings panel for auto values that read lab preferences
- where: packages/labkit/src/chrome/trialActions.tsx:26 (settingsJson)
- scenario: Draw a schema over lab preferences with shared scale 3, and declare an auto count whose resolver reads scale and falls back to 1 when absent. With no instrument report, the Settings panel merges in scale before resolving count and reads 3. Copy settings resolves against the raw trial config, where scale is absent, then merges in scale, so its JSON contains count 1 beside scale 3. The copied value should match the panel's quoted value.
- evidence: read
- severity: medium
- size: line
- cause: lab values are merged after auto resolution during export
- confidence: sure

## Copy settings includes unrelated lab preferences
- where: packages/labkit/src/chrome/trialActions.tsx:28 (settingsJson)
- scenario: Supply Lab over values containing shared scale and an unrelated app setting such as theme. An instrument draws its config over the scale schema and has its own count setting. Copy settings includes theme in the clipboard JSON because settingsConfig merges the entire lab values record, even though the instrument's settings have no theme path. The export should contain trial settings and applicable shared settings.
- evidence: read
- severity: medium
- size: function
- cause: the panel's unfiltered read context is serialized wholesale
- confidence: sure

## An unmet condition in a custom status readout leaves empty cells and dividers
- where: packages/labkit/src/chrome/regions/StatusRegion.tsx:38 (StatusRegion)
- scenario: Put a custom loading readout between two text readouts and let its render callback return null once loading finishes. The bar still renders an empty Bar.Readout with dividers on either side. If that callback is the sole end readout, it also leaves a spacer as if there were visible content at the far end.
- evidence: read
- severity: low
- size: function
- cause: callback presence is treated as rendered content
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

<!-- done: 7 findings, files read: 8 -->
