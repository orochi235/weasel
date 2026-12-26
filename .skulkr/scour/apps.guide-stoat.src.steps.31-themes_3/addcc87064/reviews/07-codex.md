## Stencil carry shows a valid landing outline on a locked boxes layer
- where: apps/guide-stoat/src/steps/31-themes/stencilDrop.ts:33 (dropStencilAction)
- scenario: Lock the boxes layer in Paint order, then drag Note from the palette over either canvas. The carry shows its usual landing outline and takes the release, but no box appears. The preview should reflect that the proposed insert is refused. Both pages use the boxes layer, and BoxInsert also chooses that layer when placement falls back to a top-level insert. Its commit returns null on the lock.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx
- size: function
- cause: carry preview ignores insert eligibility
- confidence: sure

## Connection handles intercept ordinary box presses in the zoomed-out overview
- where: apps/guide-stoat/src/steps/31-themes/handle.ts:47 (connectAffordance)
- scenario: Select Work through the Boxes tab and look at Work and Done in the default overview, which fits two 600-unit pages into 240 CSS pixels. The horizontal gap from Work's right side to Done's left side is 60 world units, at most 12 CSS pixels at that scale. Work's exclusive handle sits 20 CSS pixels to the right and overlaps Done. Pressing the handle square over Done routes to Work's connection bindings, so a click fails to pick the box or group under that point and a drag can start a connection instead. The handle should avoid covering nearby bodies or yield those presses.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/connect.ts
- size: function
- cause: fixed screen-space offset with exclusive hit ownership
- confidence: sure

## File results disappear into the toolbar overflow
- where: apps/guide-stoat/src/steps/31-themes/toolbars.tsx:132 (FileBar)
- scenario: In a narrow window, open a malformed document whose filename and error make the result longer than the File toolbar has room for. The trailing status output is folded into More. With More closed, the user sees no result, and the copy in BarLane is aria-hidden and inert, so it cannot announce the error. Open and paste results should remain available when they occur at narrow widths.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/Stoat.tsx, apps/guide-stoat/src/steps/31-themes/Stoat.css
- size: function
- cause: live status rendered as an overflowable toolbar cell
- confidence: sure

## Files read

apps/guide-stoat/src/steps/31-themes/handle.ts
apps/guide-stoat/src/steps/31-themes/menus.ts
apps/guide-stoat/src/steps/31-themes/prefs.ts
apps/guide-stoat/src/steps/31-themes/preset.ts
apps/guide-stoat/src/steps/31-themes/shell.ts
apps/guide-stoat/src/steps/31-themes/stencilDrop.ts
apps/guide-stoat/src/steps/31-themes/stencilHandler.ts
apps/guide-stoat/src/steps/31-themes/stencils.ts
apps/guide-stoat/src/steps/31-themes/theme.ts
apps/guide-stoat/src/steps/31-themes/toolbars.tsx
apps/guide-stoat/src/steps/31-themes/tools.ts

<!-- done: 3 findings, files read: 11 -->
