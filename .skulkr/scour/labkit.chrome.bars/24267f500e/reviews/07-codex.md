## The sidebar can tear out a section declared dock-only
- where: packages/labkit/src/chrome/regions/docked.ts:6 (canUndock)
- scenario: A custom sidebar contribution calls the documented ctx.undockPanel API for a section declared with undockable: false. The built-in control respects the flag, but canUndock still publishes the section as a workspace panel and isDocked removes it from the sidebar once its id is stored. Both paths should honor the section's opt-out, including when reloading a previously torn-out section that has since become dock-only.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialPanels.ts
- size: function
- cause: docking predicates ignore the section's undockable flag
- confidence: sure

## Conditional toolbar and viewport controls leave visible empty chrome
- where: packages/labkit/src/chrome/regions/ToolbarRegion.tsx:60 (renderEntry)
- scenario: A render contribution returns null until its camera or selection is ready. With only that contribution present, the toolbar still draws its framed strip and an empty group, and the viewport counterpart draws an empty bordered overlay. With other controls present, the empty wrappers also participate in layout. The status renderer skips a null contribution before laying out its bar.
- evidence: read
- severity: low
- fix: packages/labkit/src/chrome/regions/ViewportRegion.tsx
- size: function
- cause: layout checks declarations before evaluating rendered content
- confidence: sure

## A true-valued status render creates an empty readout
- where: packages/labkit/src/chrome/regions/StatusRegion.tsx:51 (cellOf)
- scenario: A status contribution uses a boolean short circuit such as render: (ctx) => ctx.zoom === null || <ZoomReadout /> to hide the readout when no camera is registered. React draws nothing for true, but cellOf allocates a readout and can draw a divider or a status strip with no content.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the empty-render check recognizes only one boolean
- confidence: sure

## The settings clipboard and panel resolve auto values against different config
- where: packages/labkit/src/chrome/trialActions.tsx:51 (settingsJson)
- scenario: A config drawn over app preferences has an auto spacing resolver that returns 12 when config.compact is true and 24 otherwise. With compact true in the lab's over store and no instrument report, the Settings panel receives settingsConfig(ctx) before resolving auto and shows 12. Copy resolves against ctx.config before merging over values, so the JSON contains spacing 24 beside compact true. The two surfaces should resolve the same value.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/builtins.tsx
- size: function
- cause: over values merge on opposite sides of auto resolution
- confidence: sure

## Render contributions still participate in the bar layout they are documented to bypass
- where: packages/labkit/src/chrome/types.ts:136 (TrialContribution)
- scenario: A toolbar contribution uses render for a custom control and shares a group with an end-marked item. The documented layout opt-out suggests the control is independent of that group's placement, but ToolbarRegion buckets it with the item and moves both behind the same spacer. The guide and type documentation should describe which layout decisions still apply.
- evidence: read
- severity: low
- fix: packages/labkit/docs/guides/1-recipes.md
- size: line
- cause: the render contract conflates custom content with placement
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

<!-- done: 5 findings, files read: 9 -->
