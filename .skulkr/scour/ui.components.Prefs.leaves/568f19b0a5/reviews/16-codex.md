## Turning off drop motion lets active slides continue
- where: packages/ui/src/components/Prefs/dropMotion.ts:57 (useDropMotion)
- scenario: Disable drop motion while a reorder slide is still in progress. The effect clears its saved geometry and returns, leaving the existing Web Animation moving the row until its duration expires. The row should settle immediately when motion is turned off.
- evidence: read
- severity: low
- fix:
- size: line
- cause: disabled branch skips animation cancellation
- confidence: sure

## A map key draft can keep showing an obsolete value
- where: packages/ui/src/components/Prefs/mapRows.ts:73 (followed)
- scenario: The owner refuses removing an entry while its key is blank, then changes that same entry's value externally. The draft row's stored stand-in is refreshed, but its displayed value remains the old one. Giving the row a valid key writes that old value back instead of carrying the current value to the new key.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: only the stand-in receives the external value
- confidence: sure

## A drop can give two tab strips the same React key
- where: packages/ui/src/components/Prefs/tabRun.ts:17 (tabRunKey)
- scenario: In a rail pane with consecutive tabs A and B, drag an ordinary leaf from elsewhere into the gap between them. The preview draws two strips, but both look up A as their first tab in the original schema. React receives duplicate sibling keys and can reuse the wrong strip or leave a stale strip when the preview changes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/PrefsPane.tsx
- size: function
- cause: original run identity is reused when a preview splits the run
- confidence: sure

## Drop hit boxes drift during slides in a scaled form
- where: packages/ui/src/components/Prefs/dropTarget.ts:91 (measure)
- scenario: Place a settings form inside a container with CSS scale(2), then move the pointer during a home-preview reflow. The row's client rect contains twice its slide translation, but measurement subtracts the unscaled translation. A pointer near a row midpoint can get the opposite before/after answer from the one it gets once the slide finishes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/dropMotion.ts
- size: function
- cause: CSS-pixel translations are subtracted from client-pixel rectangles
- confidence: sure

## Selecting the open tab scrolls to its button instead of its marked panel
- where: packages/ui/src/components/Prefs/selection.ts:196 (useSelectedRow)
- scenario: In a rail pane, scroll down within an open tab and select the tab group from an external schema outline. The tab button and panel share its path, so the first matching element is the button. The hook consumes the scroll request there, even though the selection outline is on the panel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first path match ignores where the selection is drawn
- confidence: likely

## Retired tags produce inconsistent union choices across a selection
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:143 (renderLeaf)
- scenario: Select two records after a schema removes a union variant, with one record holding its retired tag and the other already holding the default variant. Each record on its own shows the default variant. Together they show a mixed variant selector and hide its fields, even though both have the same effective variant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mixed variant comparison uses raw tags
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

<!-- done: 6 findings, files read: 43 -->
