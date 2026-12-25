## Drop reflow applies an ancestor's movement twice below a flattened fragment
- where: packages/ui/src/components/Prefs/dropMotion.ts:73 (useDropMotion)
- scenario: A drop shifts a framed group that contains a nonempty fragment. The fragment has display: contents and gets no measured position, so the fragment's rows find no carried displacement from their nearest marked ancestor. They animate the group's displacement themselves while riding the group's animation, visibly overshooting their old positions.
- evidence: read
- severity: medium
- size: function
- cause: flattened elements break displacement propagation
- confidence: sure

## Scrolling an outer pane leaves nested scroller targets at their old screen positions
- where: packages/ui/src/components/Prefs/dropTarget.ts:195 (hit)
- scenario: During a drag with an active drop preview, scroll an outer preferences pane containing a separately scrolling region. Boxes inside the inner region use its frozen viewport rectangle and only the inner region's scroll delta, so the visible rows can hit the wrong target or none after the outer scroll.
- evidence: read
- severity: medium
- size: function
- cause: hit testing accounts for only the nearest scroll ancestor
- confidence: sure

## Map drafts overwrite a different row when keys collide
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:48 (entryContext)
- scenario: In a selection panel, rename the first of two numeric map entries to the second one's key, leaving the first row visible as a draft of a key. Drag its live slider. The preview writes directly to that key in the whole map and changes the second row's stored value. On settle MapEditor serializes the rows in order and the unchanged second row wins, so the preview and commit edit different values.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/MapEditor.tsx
- size: design
- cause: draft writes bypass map row serialization
- confidence: sure

## Malformed union tags use inconsistent variants across selection sizes
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:143 (renderLeaf)
- scenario: Select two targets whose persisted camera settings contain different payloads with obsolete variant tags. Each target alone shows the default variant and its fields. Together both unknown tags compare equal as undefined and the picker still shows the default variant, but the field updates receive the original obsolete payloads and tag those payloads as the default variant. The corresponding single-target edit starts with the default payload.
- evidence: read
- severity: medium
- size: function
- cause: mixed updates bypass union value normalization
- confidence: sure

## Tabs with visible lead content disappear when their fields are hidden
- where: packages/ui/src/components/Prefs/objectRows.tsx:101 (drawnChildren)
- scenario: A surface provides an explanatory note through parts.lead for a tab whose fields all fail showIf. The composed content contains the note, but the tab is discarded because the field rows are empty. A tab with visible content should remain available.
- evidence: read
- severity: low
- size: line
- cause: emptiness check omits lead content
- confidence: sure

## Retyping a map key can restore a value the owner has since changed
- where: packages/ui/src/components/Prefs/mapRows.ts:68 (followed)
- scenario: A controlled MapEditor keeps its entry `North: 10` when the key field is temporarily cleared. The draft row therefore stands for North. An external edit updates North to 20 while that row is still being typed. Synchronization updates only the standing entry, leaving 10 displayed. Finishing the key as South writes 10 back despite the owner's update.
- evidence: read
- severity: medium
- size: line
- cause: standing entry refresh leaves its displayed value stale
- confidence: sure

## A held row loses its own drop target at the start of a drag
- where: packages/ui/src/components/Prefs/dropTarget.ts:262 (prefDropTargetAt)
- scenario: Start an existing-node drag with the supported home preview, then query over the original row. Home replaces the real row with a non-pickable placeholder. Since home clears data-dropping, hit testing discards the pre-preview frame and measures the placeholder layout. The original row can no longer answer, so the same point may resolve to a neighboring row or the group instead.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/drop.ts
- size: function
- cause: home is treated as unchanged layout despite replacing pickable elements
- confidence: sure

## Turning off drop motion leaves an in-flight slide running
- where: packages/ui/src/components/Prefs/dropMotion.ts:59 (useDropMotion)
- scenario: Switch the form's drop motion off mid-slide. The layout effect clears the position snapshot and returns before collecting or cancelling animations, so rows keep moving until their current animations finish.
- evidence: read
- severity: low
- size: function
- cause: disabled path clears tracking without cancelling animations
- confidence: sure

## A pending callback disables a replacement action
- where: packages/ui/src/components/Prefs/useLeafAction.tsx:65 (useLeafAction)
- scenario: Press a local action whose promise waits for an operation, then change the schema at the same path to show a different local action, such as a recovery button. The mounted hook keeps the first action's pending boolean and disables the replacement until the original operation settles.
- evidence: read
- severity: medium
- size: function
- cause: pending state has no action identity
- confidence: sure

## Files read

packages/ui/src/components/Prefs/UnionPicker.stories.tsx
packages/ui/src/components/Prefs/UnionPicker.tsx
packages/ui/src/components/Prefs/actionShortcutText.ts
packages/ui/src/components/Prefs/aliasDisabledAt.ts
packages/ui/src/components/Prefs/commitPolicy.ts
packages/ui/src/components/Prefs/compound.ts
packages/ui/src/components/Prefs/drop.ts
packages/ui/src/components/Prefs/dropMotion.ts
packages/ui/src/components/Prefs/dropTarget.ts
packages/ui/src/components/Prefs/entry.ts
packages/ui/src/components/Prefs/fragment.module.css
packages/ui/src/components/Prefs/frames.tsx
packages/ui/src/components/Prefs/groupHeading.tsx
packages/ui/src/components/Prefs/hidden.module.css
packages/ui/src/components/Prefs/hidden.tsx
packages/ui/src/components/Prefs/index.ts
packages/ui/src/components/Prefs/leafAtValues.ts
packages/ui/src/components/Prefs/leafField.ts
packages/ui/src/components/Prefs/mapRows.ts
packages/ui/src/components/Prefs/objectFieldContext.ts
packages/ui/src/components/Prefs/objectRows.tsx
packages/ui/src/components/Prefs/offTitle.module.css
packages/ui/src/components/Prefs/offTitle.tsx
packages/ui/src/components/Prefs/prefField.tsx
packages/ui/src/components/Prefs/prefLeaf.story.tsx
packages/ui/src/components/Prefs/prefNumberScale.ts
packages/ui/src/components/Prefs/railWidth.tsx
packages/ui/src/components/Prefs/readout.ts
packages/ui/src/components/Prefs/registeredActions.ts
packages/ui/src/components/Prefs/renderContext.ts
packages/ui/src/components/Prefs/renderLeaf.tsx
packages/ui/src/components/Prefs/reset.tsx
packages/ui/src/components/Prefs/schema.ts
packages/ui/src/components/Prefs/scrollbar.ts
packages/ui/src/components/Prefs/selection.css
packages/ui/src/components/Prefs/selection.ts
packages/ui/src/components/Prefs/splitRows.ts
packages/ui/src/components/Prefs/stuckHeading.ts
packages/ui/src/components/Prefs/surfaceControls.ts
packages/ui/src/components/Prefs/tabRun.ts
packages/ui/src/components/Prefs/unmatchedRenderers.ts
packages/ui/src/components/Prefs/useLeafAction.tsx
packages/ui/src/components/Prefs/useParamsPolicy.ts

<!-- done: 9 findings, files read: 43 -->
