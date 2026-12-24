## A cut whose anchor row disappears can resume an obsolete drag
- where: packages/ui/src/components/ItemList/cutDragSession.ts:59 (startCutDrag)
- scenario: Drag a cut anchored to Sketch, filter Sketch out while keeping other rows, then restore it before pointer-up. The controlled cuts deliberately retain names of filtered rows. The session therefore stays live even while its original cut cannot split the rows, then resumes and can commit a move when Sketch returns. Losing the cut during the drag should cancel the gesture.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/cutDrag.tsx
- size: function
- cause: checks the saved cut name without checking whether it still draws
- confidence: sure

## A deferred keyboard move can drop focus from the cut
- where: packages/ui/src/components/ItemList/listCuts.tsx:92 (useListCuts)
- scenario: A controlled list uses cutBusy to show that an arrow-key move is waiting on confirmation. The busy render still has the old cuts and clears the pending focus request. When confirmation moves the bar to a different gap and its DOM node is moved or replaced, focus falls to the document and the user cannot keep moving it with the arrows.
- evidence: read
- severity: medium
- size: function
- cause: clears pending focus on the first unrelated render
- confidence: sure

## A horizontal list clips its leading drop marker at the scrollport edge
- where: packages/ui/src/components/ItemList/ItemList.module.css:103
- scenario: Show a row reorder with axis="x", no leading cut or group head, dropIndex={0}, and the list scrolled to its start. The whole marker lies outside the first row on the clipped side of the overflow-x scrollport, so there is no visible drop feedback before that row.
- evidence: read
- severity: medium
- size: function
- cause: external shadow at scrollport boundary
- confidence: sure

## A nested grid's controls can be mistaken for the outer row's controls
- where: packages/ui/src/components/ItemList/useRowInput.ts:71 (useRowInput)
- scenario: Put an inner list with buttons in an outer grid row's label and also give the outer row trailing buttons. Right from the outer label in a vertical list can enter the inner list's first trailing button because the descendant query finds that cell first, skipping the outer row's actual controls.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/ItemList.tsx
- size: line
- cause: searches all descendants for a direct child cell
- confidence: sure

## Suppressing the empty placeholder still reserves a text line in measurement
- where: packages/ui/src/components/ItemList/domItemList.tsx:36 (itemListFaceOf)
- scenario: Measure and draw a rowless list with empty={false} to suppress the default dash. The DOM draws only the padded box, but the adapter supplies an empty string and measureEmpty counts the one empty line returned by wrapWords, making the measured height one line taller.
- evidence: read
- severity: low
- fix: packages/ui-logic/src/rowList.ts
- size: function
- cause: empty text always counts as a line
- confidence: sure

## A keyboard move back to the saved gap leaves the cut at its drag preview
- where: packages/ui/src/components/ItemList/listCuts.tsx:120 (useListCuts)
- scenario: Focus the earliest legal cut, drag it several gaps forward, then press Home while holding the pointer. Home targets the original gap and the handler compares against the owner's cuts, so it returns without ending the drag. Releasing the pointer then saves the forward position despite the keyboard request to return to the start.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/cutDrag.tsx
- size: function
- cause: keyboard move treats matching controlled state as a no-op while a preview is active
- confidence: likely

## Files read
packages/ui/src/components/ItemList/CutBar.module.css
packages/ui/src/components/ItemList/CutBar.tsx
packages/ui/src/components/ItemList/ItemList.cuts.stories.tsx
packages/ui/src/components/ItemList/ItemList.module.css
packages/ui/src/components/ItemList/ItemList.stories.module.css
packages/ui/src/components/ItemList/ItemList.stories.tsx
packages/ui/src/components/ItemList/ItemList.tsx
packages/ui/src/components/ItemList/cutDrag.tsx
packages/ui/src/components/ItemList/cutDragSession.ts
packages/ui/src/components/ItemList/cutKeys.ts
packages/ui/src/components/ItemList/domItemList.tsx
packages/ui/src/components/ItemList/index.ts
packages/ui/src/components/ItemList/listCuts.tsx
packages/ui/src/components/ItemList/useRowInput.ts
<!-- done: 6 findings, files read: 14 -->
