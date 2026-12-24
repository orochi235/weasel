## The overview bypasses the minimum resize size
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:245 (StoatEditor)
- scenario: Resize Start below 60 by 40 in the overview. The overview uses the default resize behavior and can write dimensions that the main canvas's resize behavior rejects, even though both edit the same box.
- evidence: read
- severity: medium
- size: line
- cause: selectTool options passed only to the main canvas
- confidence: sure

## Hiding a page leaves its paper and caption visible
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:103 (StoatEditor)
- scenario: In Paint order, turn off page-1. Its scene content disappears, but the white sheet and the caption remain. The paper and captions are both fed the full placed-page array, so hiding the page run or the boxes layer likewise leaves all sheets and captions on screen.
- evidence: read
- severity: medium
- size: function
- cause: page chrome ignores effective scene visibility
- confidence: sure

## Connection drags snap to hidden boxes
- where: apps/guide-stoat/src/steps/30-kit/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide Work in Paint order, then drag Start's connection near Work's old center. The center snap can pull the endpoint and draw a mark at the hidden box, but releasing there cannot connect to it. Render order and drawn bounds still include that node, whereas picking filters it out.
- evidence: read
- severity: medium
- size: line
- cause: center candidates skip the effective visibility check
- confidence: sure

## A modified click on a connection handle falls through the claimed press
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:116 (connectContribution)
- scenario: Hold Shift or Ctrl before pressing a connection handle, then release without moving. The handle claims the pointer and the drag binding supports those modifiers, but the click binding matches only unmodified input. The claimed click falls through and produces the development warning that the grab action is meant to prevent.
- evidence: read
- severity: low
- size: line
- cause: click binding omits the supported modifier roles
- confidence: sure

## A clean Paste leaves the previous omission message on screen
- where: apps/guide-stoat/src/steps/30-kit/clipboard.ts:38 (useStoatClipboard)
- scenario: Copy and paste a link without its boxes to get an omission message. Then copy Start and click Paste. Start is pasted successfully, but the file status still says the paste left something out because the clipboard hook only reports nonempty omissions.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/clipboard.ts, apps/guide-stoat/src/steps/30-kit/Stoat.tsx
- size: function
- cause: paste status is only updated on omissions
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/Stoat.tsx
apps/guide-stoat/src/steps/30-kit/StoatMenuBar.tsx
apps/guide-stoat/src/steps/30-kit/StylePanel.tsx
apps/guide-stoat/src/steps/30-kit/TreePanel.tsx
apps/guide-stoat/src/steps/30-kit/arrange.ts
apps/guide-stoat/src/steps/30-kit/centers.ts
apps/guide-stoat/src/steps/30-kit/clipboard.ts
apps/guide-stoat/src/steps/30-kit/commands.ts
apps/guide-stoat/src/steps/30-kit/connect.ts
apps/guide-stoat/src/steps/30-kit/document.ts
apps/guide-stoat/src/steps/30-kit/drawBox.ts

<!-- done: 5 findings, files read: 11 -->
