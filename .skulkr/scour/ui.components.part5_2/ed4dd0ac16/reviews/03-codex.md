## An open MenuButton stays actionable when it becomes held
- where: packages/ui/src/components/MenuButton/MenuButton.tsx:133 (MenuButton)
- scenario: Open a menu for the current value, then turn on the enclosing read-only scope while focus is in the menu. ButtonTooltip blocks presses on the trigger, but the already mounted portal still lets Enter run the row. Becoming held should prevent further choices.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: function
- cause: hold applied only to trigger
- confidence: sure

## MenuButton drops callback-ref cleanup
- where: packages/ui/src/components/MenuButton/MenuButton.tsx:87 (MenuButton)
- scenario: Pass a React callback ref that observes the trigger with a ResizeObserver and returns a function to disconnect it. Removing the button calls the forwarding ref with null, but never runs the returned disconnect function, leaving the observation behind.
- evidence: read
- severity: low
- fix: packages/react/src/assignRef.ts
- size: function
- cause: ref callback return discarded
- confidence: sure

## Releasing one finger can merge away a mesh handle another finger is still dragging
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:68 (MeshHandles)
- scenario: Drag one patch's control onto a same-kind control on an earlier patch, then press a separate handle with a second finger and release that second finger. Whether the second handle moved or stayed still, its release clears the frozen groups. The first finger's circle now merges into the earlier patch's circle and disappears while the drag still owns it. Grouping should stay frozen until the shared edit ends.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-pointer release clears shared grouping
- confidence: sure

## Replacing a mesh mid-drag can leave a corner handle pointing to a removed patch
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:65 (MeshHandles)
- scenario: Drag a corner on patch 2, then replace the controlled mesh with a one-patch mesh while the overlay stays mounted. The frozen handle falls back to its old coordinate, keeping the captured circle alive. The next move passes the missing patch into the renderer's corner-control walk and throws. The obsolete edit should end when the patch goes away.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frozen patch references survive topology replacement
- confidence: sure

## Escape can restore a rounded alpha after an external update during a drag
- where: packages/ui/src/components/OpacityRange/OpacityRange.tsx:32 (OpacityRange)
- scenario: Start at 0.404, drag to 70%, then have the controlled parent set 0.6 while the pointer remains down. Drag again and press Escape. The native edit still restores its starting 40%, but alphaAt has replaced its saved origin with 0.6 and emits 0.4. The documented restore is 0.404.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: infers edit origin from changing controlled prop
- confidence: sure

## A disabled opacity range can retain a visible thumb outline
- where: packages/ui/src/components/OpacityRange/OpacityRange.module.css:27 (disabled thumb rules)
- scenario: Disable the slider in a theme that gives --wzl-bevel-raised a visible shadow. Its thumb background becomes transparent, but InlineRange still applies the thumb's bevel shadow, leaving a thumb outline where the disabled styling is meant to leave only the groove.
- evidence: read
- severity: low
- fix:
- size: line
- cause: thumb shadow survives background override
- confidence: sure

## Dropping a page that was deleted mid-drag still calls onMove
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:78 (usePageTabs)
- scenario: Start dragging page B, delete it via a document update while the strip stays mounted, then release. The drag helper retains B's id and treats its now-empty source indices as a non-no-op. The strip passes -1 into movedIndex and invokes onMove for the missing B. A caller that looks up B and reinserts the result can corrupt the page list. Deletion should invalidate the drop.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing dragged page treated as valid source
- confidence: sure

## A removed page reopens its rename field if it returns
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:48 (usePageTabs)
- scenario: Open page B's rename field and delete B by an external document update without unmounting PageTabs. Removing the focused field does not deliver its React blur handler. Undo the delete with the same page id and the old editing id mounts a new field and steals focus. Removing the page should end its rename.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: editing id survives page removal
- confidence: sure

## An unchanged page name with edge whitespace gets rewritten
- where: packages/ui/src/components/PageTabs/RenameField.tsx:19 (RenameField)
- scenario: A caller supplies the imported name " Cover ". Double-press its tab and press Enter immediately. The field trims the unchanged text to "Cover", compares it to the untrimmed initial name and calls onRename. Leaving the text alone should leave the stored name alone.
- evidence: read
- severity: low
- fix:
- size: line
- cause: normalized draft compared with raw initial value
- confidence: sure

## Enter in a page rename field can also submit its enclosing form
- where: packages/ui/src/components/PageTabs/RenameField.tsx:35 (RenameField)
- scenario: Put PageTabs in a form with a submit button, edit a page name, and press Enter. The key handler commits the rename and stops propagation, but leaves the native Enter default available for implicit form submission. Enter in this field should finish the rename without submitting the form.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: handled Enter does not prevent default
- confidence: likely

## Drag-selecting a page name can scroll a curved strip
- where: packages/ui/src/components/PageTabs/PageTabsAlong.tsx:48 (PageTabsAlong)
- scenario: Use an overflowing curved strip with onRename and without onMove, open a rename field, then drag across the text to select it. The outer capture handler starts a run-scroll session before the input can stop bubbling. Crossing the scroll threshold takes pointer capture and scrolls the strip during the text selection. The field should keep the pointer gesture.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: scroll capture includes rename input
- confidence: sure

## The navigation-only story cannot switch pages
- where: packages/ui/src/components/PageTabs/PageTabs.stories.tsx:51 (NavigateOnly)
- scenario: Open NavigateOnly and choose Page 1 by click or keyboard. The supplied callback discards the choice and current stays hardcoded to "b", so Page 2 stays selected. The story says the strip navigates and should demonstrate its controlled selection changing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: controlled selection never updated
- confidence: sure

## Files read

packages/ui/src/components/MenuButton/MenuButton.tsx
packages/ui/src/components/MenuButton/index.ts
packages/ui/src/components/MeshEditor/MeshEditor.module.css
packages/ui/src/components/MeshEditor/MeshEditor.stories.tsx
packages/ui/src/components/MeshEditor/MeshEditor.tsx
packages/ui/src/components/MeshEditor/MeshHandles.stories.module.css
packages/ui/src/components/MeshEditor/MeshHandles.stories.tsx
packages/ui/src/components/MeshEditor/MeshHandles.tsx
packages/ui/src/components/MeshEditor/index.ts
packages/ui/src/components/OpacityRange/OpacityRange.module.css
packages/ui/src/components/OpacityRange/OpacityRange.stories.tsx
packages/ui/src/components/OpacityRange/OpacityRange.tsx
packages/ui/src/components/OpacityRange/index.ts
packages/ui/src/components/PageTabs/PageTabs.module.css
packages/ui/src/components/PageTabs/PageTabs.stories.module.css
packages/ui/src/components/PageTabs/PageTabs.stories.tsx
packages/ui/src/components/PageTabs/PageTabs.tsx
packages/ui/src/components/PageTabs/PageTabsAlong.tsx
packages/ui/src/components/PageTabs/RenameField.tsx
packages/ui/src/components/PageTabs/index.ts
packages/ui/src/components/PageTabs/usePageTabs.tsx

<!-- done: 12 findings, files read: 21 -->
