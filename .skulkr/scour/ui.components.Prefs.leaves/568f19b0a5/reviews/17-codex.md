## A disabled motion option leaves the current drop animation running
- where: packages/ui/src/components/Prefs/dropMotion.ts:57 (useDropMotion)
- scenario: Switch drop motion off while a row is sliding → the row keeps animating until the old animation finishes. The option should stop the slide immediately.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/dropMotion.ts
- size: line
- cause: early return before animation cancellation
- confidence: sure

## An unregistered action is reported as enabled by the leaf hook
- where: packages/ui/src/components/Prefs/useLeafAction.tsx:89 (useLeafAction)
- scenario: Render a leaf naming an action before its registry entry mounts, using the exported hook to drive a custom button → disabled is false and clicking silently does nothing. The hook's contract calls for a disabled button when the leaf fires nothing.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/useLeafAction.tsx
- size: line
- cause: missing action omitted from disabled calculation
- confidence: sure

## Picking up a row removes it from drop hit testing
- where: packages/ui/src/components/Prefs/dropTarget.ts:58 (formAttrs)
- scenario: Hold an existing row with a home drop and ask for a target beside that row. The home render replaces the row with a placeholder that has no path attribute. Because home clears data-dropping, hit testing overwrites the baseline with the placeholder layout and can return a neighboring row or the containing group. The baseline should still describe the original row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/dropTarget.ts
- size: line
- cause: home preview treated as an unchanged hit-test frame
- confidence: sure

## An external map update leaves a retyped row showing its old value
- where: packages/ui/src/components/Prefs/mapRows.ts:73 (followed)
- scenario: An owner refuses a rename to an empty key, so the editor keeps a draft row standing for stored entry region with value East. The owner changes region to West. The reconciler updates stands.value but continues drawing East from row.value. Typing a valid key now submits East under that key and loses the external update.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/mapRows.ts
- size: function
- cause: reconciliation updates the backing entry without reconciling the row value
- confidence: sure

## Nested union fields can take tab keys from an inactive variant
- where: packages/ui/src/components/Prefs/tabRun.ts:43 (leafInside)
- scenario: Two union variants both have an object field named options, with different tab groupings. Select the second variant and render options. The source lookup takes the first variant's options schema. If a condition hides the second variant's first tab, the remaining strip can receive a new key and remount, losing its open tab. The pre-condition lookup should use the active variant.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/tabRun.ts
- size: function
- cause: variant traversal stops at the first matching field name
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

<!-- done: 5 findings, files read: 43 -->
