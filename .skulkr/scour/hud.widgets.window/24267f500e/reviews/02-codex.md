## Round windows ignore the configured minimum height

- where: packages/hud/src/widgets/window/windowLayout.ts:40 (windowLayoutFor)
- scenario: Create a round window with minWidth 80 and minHeight 160, then resize it to a 100 px diameter. Construction, setBounds, and dragging all allow the height to fall below 160 even though the window can satisfy both minima by using a 160 px square.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: round minimum derived only from minWidth
- confidence: sure

## Round corner resize cannot shrink along one axis

- where: packages/hud/src/widgets/window/roundZones.ts:49 (squareDrag)
- scenario: Grab the southeast rim of a 200 px round window and drag 30 px left with no vertical movement. The rectangular proposal is 170 × 200 and the square stays 200 × 200. Moving inward along either axis should shrink a rim that responds along the southeast diagonal.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/window/windowDrag.ts
- size: function
- cause: maximum extent substitutes for projecting pointer travel
- confidence: sure

## A close-box drag can close the window on release

- where: packages/hud/src/widgets/window/windowDrag.ts:92 (release)
- scenario: Press the close box, drag out of it, then return and release over the close box. Move events mark the press as dragged, but release still calls onClose. The close box should activate on a click.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: missing drag check on close activation
- confidence: sure

## A rect window can lose its entire move grip

- where: packages/hud/src/widgets/window/windowLayout.ts:38 (windowLayoutFor)
- scenario: Make a bare passing rectangle with metrics { edge: 10, grip: 10 }. The entire top strip is assigned to the north resize band, and every interior point passes input. The window has no way to move even though the layout promises a grip for passing interiors.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: grip height allowed to equal resize band
- confidence: sure

## The visible top of the close box resizes the window

- where: packages/hud/src/widgets/window/zones.ts:46 (zoneAt)
- scenario: With default metrics the close box starts 5 px below the top edge, while the north resize band runs 6 px deep. A click in the first pixel of the close box starts a resize. A larger closeSize such as 20 exposes the same mismatch over 4 px of box height and reaches the visible close glyph.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/window/windowFrame.ts, packages/hud/src/widgets/window/windowLayout.ts
- size: function
- cause: close box centered across resize boundary
- confidence: sure

## Host clamping moves the frame after its content has been drawn

- where: packages/hud/src/widgets/window/window.ts:178 (createWindow.draw)
- scenario: Show a 100 px wide window at x=300 on a 500 px canvas with a content painter, then narrow the canvas to 350 px. The HUD reads contentRect and builds the old clip before drawing the frame. The frame's draw clamps x to 250, leaving the painter and clip at the previous position for that render. The same separation occurs on a first draw that clamps the window.
- evidence: read
- severity: medium
- fix: packages/hud/src/layerDraw.ts
- size: design
- cause: bounds changed during the second draw pass
- confidence: sure

## Cancelling a drag can undo the host's resize clamp

- where: packages/hud/src/widgets/window/windowDrag.ts:68 (createWindowDrag)
- scenario: Begin moving a 100 px wide window from x=400 on a 500 px canvas. While the drag is active, narrow the canvas to 350 px and let the window redraw. Escape cancels the edit and sends x=400 back through host.place without clamping. The window ends wholly outside the canvas, and later draws see the same host dimensions so they do not recover it.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/window/window.ts
- size: function
- cause: edit rollback bypasses current host geometry
- confidence: sure

## A compact bare passing window can have no content area

- where: packages/hud/src/widgets/window/windowLayout.ts:39 (windowLayoutFor)
- scenario: Create a 40 × 30 bare passing rectangle with minWidth 40, minHeight 30, and metrics { edge: 16, grip: 18 }. The accepted bounds yield a content height of -4, so a configured painter is skipped and there is no passing interior. A usable minimum must account for the frame bands as well as the requested minima. The round equivalent can also lose its interior when the side is at most twice the rim inset.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: caller minima replace the geometric minimum
- confidence: sure

## Window titles can extend below the titlebar

- where: packages/hud/src/widgets/window/windowFrame.ts:121 (drawWindowFrame)
- scenario: Pass a title copied from a two-line label, such as "Preview\nDetails", to a default titled window. Ellipsizing never turns explicit line breaks into one line, and the resulting text command is not clipped to the titlebar. Text layout can paint a line into the interior instead of showing a one-line title.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: width truncation used without normalizing line breaks
- confidence: likely

## Cached title truncation survives asynchronous font loading

- where: packages/hud/src/widgets/window/window.ts:143 (createWindow.deps)
- scenario: Draw a narrow window with a title before its default font loads, then draw it after the face arrives. The title was truncated using estimated widths, and HUD frame caching can reuse the already truncated string because the font name and widget revision are unchanged. If the real font is narrower, the extra title characters that now fit remain missing until an unrelated frame invalidation.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: font generation missing from frame dependencies
- confidence: sure

## Files read

packages/hud/src/widgets/rect.ts
packages/hud/src/widgets/text.ts
packages/hud/src/widgets/widgets.stories.module.css
packages/hud/src/widgets/window/roundZones.ts
packages/hud/src/widgets/window/window.ts
packages/hud/src/widgets/window/windowDrag.ts
packages/hud/src/widgets/window/windowFrame.ts
packages/hud/src/widgets/window/windowLayout.ts
packages/hud/src/widgets/window/windowLook.ts
packages/hud/src/widgets/window/zones.ts

<!-- done: 10 findings, files read: 10 -->
