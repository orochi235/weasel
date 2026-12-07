## An open MenuButton can still run actions after it becomes disabled
- where: packages/ui/src/components/MenuButton/MenuButton.tsx:134 (MenuButton)
- scenario: Open a menu, then disable the button through a prop or its disabled scope while the menu has focus. The trigger becomes disabled, but the existing portal stays open and its enabled rows still run their actions.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MenuButton/MenuButton.tsx
- size: function
- cause: disabled state is applied only to the trigger
- confidence: sure

## MenuButton drops cleanup returned by its callback ref
- where: packages/ui/src/components/MenuButton/MenuButton.tsx:85 (MenuButton)
- scenario: Pass a React 19 callback ref that observes the button and returns an unsubscribe function. Removing the button calls the wrapper with null and never invokes the cleanup the caller returned.
- evidence: read
- severity: low
- fix: packages/react/src/assignRef.ts, packages/ui/src/components/MenuButton/MenuButton.tsx
- size: function
- cause: forwarded callback return value is discarded
- confidence: sure

## MeshEditor leaves the patch swatch at the old color throughout a commit-only edit
- where: packages/ui/src/components/MeshEditor/MeshEditor.tsx:70 (MeshEditor)
- scenario: Supply only onChange and drag a corner's opacity. ColorField previews its own draft, but MeshEditor drops the live paint and the patch swatch continues to draw the original colors until release.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MeshEditor/MeshEditor.tsx
- size: function
- cause: parent drops preview without a draft
- confidence: sure

## Releasing one mesh handle can regroup a different handle still being dragged
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:68 (MeshHandles)
- scenario: With two touches, drag a corner of the later patch onto an earlier patch's corner, then release the other finger. The first release clears frozen groups even though the shared edit stays active. Regrouping removes the still-dragged corner's SVG node in favor of the earlier patch's handle, interrupting its drag. Releasing a second touch that never moved also clears the groups.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MeshEditor/MeshHandles.tsx
- size: function
- cause: group lifetime is tied to individual pointers
- confidence: sure

## Replacing a mesh with fewer patches can make the next corner drag event throw
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:69 (MeshHandles)
- scenario: Start dragging a corner on patch two, then replace the controlled value with a one-patch mesh while the pointer is held. The frozen handle remains rendered at its fallback position. Its next move calls moveMeshHandle with the removed patch index, and carriedBy reads the missing patch.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MeshEditor/MeshHandles.tsx
- size: function
- cause: frozen point references outlive the patch structure
- confidence: sure

## OpacityRange rounds away the starting alpha when a caller normalizes previews
- where: packages/ui/src/components/OpacityRange/OpacityRange.tsx:32 (OpacityRange)
- scenario: Start at 95/255 and have onInput store byte-quantized alpha. Drag to 51%, which the parent rerenders as 130/255. Escape sends back the slider's original 37%, but alphaAt mistakes the quantized preview for a fresh edit and emits 0.37. The same parent normalization stores 94/255, one byte below the starting alpha.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/OpacityRange/OpacityRange.tsx, packages/ui/src/components/InlineRange/useRangeEdit.ts
- size: design
- cause: value equality substitutes for an edit boundary
- confidence: sure

## A disabled opacity slider still shows its accent fill and thumb shadow
- where: packages/ui/src/components/OpacityRange/OpacityRange.module.css:19 (disabled range rules)
- scenario: Disable the 70% slider in the story. The rules restyle the native track pseudo-element, but InlineRange paints the accent gradient on the input itself. The gradient remains visible on the disabled slider, and a theme with a raised bevel still draws the transparent thumb's shadow.
- evidence: read
- severity: low
- fix: packages/ui/src/components/OpacityRange/OpacityRange.module.css
- size: function
- cause: disabled styling overrides only part of the shared range skin
- confidence: sure

## Dropping a tab that was removed during its drag still calls onMove with that page
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:80 (usePageTabs)
- scenario: Start dragging page B, remove B in a controlled update, then release. The drag session survives on the tab list. The lookup returns -1 and movedIndex returns a gap index, so onMove receives a page that no longer exists. The story's move handler would insert undefined and fail when rendering the pages.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PageTabs/usePageTabs.tsx
- size: line
- cause: missing dragged id is treated as a reorder
- confidence: sure

## A held tab strip can resume an old reorder when the hold is lifted
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:79 (usePageTabs)
- scenario: Start dragging a tab, put the strip in read-only mode before release, then lift read-only while the pointer is still down. The ghost and target keep tracking while held, and release calls onMove for the original drag once editing becomes available again.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PageTabs/usePageTabs.tsx, packages/ui/src/useReorderDragList.ts
- size: function
- cause: hold gates the callback without ending the active drag
- confidence: sure

## A deleted page can come back with its rename field still open
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:48 (usePageTabs)
- scenario: Double-press a tab to rename it, remove that page through a controlled update while the input has focus, then undo the deletion with the same id. The deleted input unmounts without a blur event and editing retains its id. The restored tab unexpectedly opens its rename field and takes focus.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PageTabs/usePageTabs.tsx
- size: line
- cause: rename state outlives its page
- confidence: sure

## Ending an untouched rename can trim an existing page name
- where: packages/ui/src/components/PageTabs/RenameField.tsx:19 (RenameField)
- scenario: Open rename on a page whose stored name is ` Overview `, then press Enter or click away without typing. The field emits `Overview` and triggers a rename even though the user left the text as it was.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PageTabs/RenameField.tsx
- size: line
- cause: trimmed draft is compared with the raw initial name
- confidence: sure

## Drag reorder on a closed track jumps between the first and last gap at the seam
- where: packages/ui/src/components/PageTabs/PageTabsAlong.tsx:42 (PageTabsAlong)
- scenario: Put page tabs along an overflowing ring and drag across its seam. Each event projects the pointer without the previous projection, so a small move from just before the seam to just after it jumps from nearly the run's full length to nearly zero. The drop marker and reorder jump to the opposite end of the list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PageTabs/PageTabsAlong.tsx, packages/ui/src/useReorderDragList.ts
- size: function
- cause: closed-run projection has no per-drag anchor
- confidence: sure

## Tab activation repeats while Enter is held down
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:162 (createKeyCapture)
- scenario: Focus the current tab and hold Enter through keyboard auto-repeat. Every repeated keydown calls onSelect for the same tab, so a caller that navigates or reloads on selection runs that action repeatedly for one press.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PageTabs/usePageTabs.tsx
- size: line
- cause: activation handler accepts auto-repeat
- confidence: sure

## Canceling a corner opacity edit can change the starting paint's stored color
- where: packages/ui/src/components/MeshEditor/MeshEditor.tsx:82 (MeshEditor)
- scenario: Start with a corner stored as `#f00`, echo onInput into the controlled paint, drag its opacity, then press Escape. ColorField restores the starting opacity by composing an eight-digit hex color. MeshEditor forwards that normalized color, so the paint seen before onCancel contains `#ff0000ff` instead of the original `#f00`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MeshEditor/MeshEditor.tsx
- size: function
- cause: cancellation reconstructs paint from a normalized child value
- confidence: sure

## Dragging to select a page name can scroll the curved tab strip
- where: packages/ui/src/components/PageTabs/PageTabsAlong.tsx:51 (PageTabsAlong)
- scenario: Use an overflowing curved strip with onRename and no onMove. Open a name field and drag across its text to select part of the name. The strip's capture handler starts a run-scroll gesture before RenameField can contain the pointer event. Once the drag crosses the scroll threshold, the strip takes pointer capture and moves the tabs.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PageTabs/PageTabsAlong.tsx
- size: line
- cause: scroll capture accepts presses inside a text input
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

<!-- done: 15 findings, files read: 21 -->
