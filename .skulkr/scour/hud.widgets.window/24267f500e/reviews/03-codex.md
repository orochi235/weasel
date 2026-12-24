## A close-box drag closes the window if it returns to the close box
- where: packages/hud/src/widgets/window/windowDrag.ts:92 (release)
- scenario: Press the close box, drag outside it past the drag threshold, then return and release inside it. The move records that the press became a drag, but release invokes onClose anyway. A drag should cancel the close click.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: close release ignores drag state
- confidence: sure

## A perpendicular wobble prevents a round corner grip from shrinking the window
- where: packages/hud/src/widgets/window/roundZones.ts:50 (squareDrag)
- scenario: Drag the southeast rim handle on a 160 px circle 30 px left with no vertical travel. Both the grip and its resize cursor indicate a resize, but the unchanged 160 px height wins over the proposed 130 px width and nothing moves. A 1 px outward wobble instead grows the circle. Corner travel should produce a single signed resize along the corner direction.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: maximum absolute extent discards inward travel
- confidence: sure

## A round window ignores its declared minimum height
- where: packages/hud/src/widgets/window/windowLayout.ts:40 (windowLayoutFor)
- scenario: Create a round window at 160 by 160 with minHeight 140 and drag its east rim 50 px inward. The 80 px default minimum width also becomes the sole minimum height, so the window becomes 110 by 110. The square minimum should honor both explicit constraints.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: round minimum derives exclusively from width
- confidence: sure

## A short titlebar puts part of the visible close glyph in the resize band
- where: packages/hud/src/widgets/window/zones.ts:50 (zoneAt)
- scenario: Set metrics.titleH to 12 to make the chrome smaller, leaving edge 6 and closeSize 14. The painted glyph is centered on y+6, and its upper half is in the north resize band. Press the upper stroke of the visible close glyph and drag, and the window resizes. Frame layout and hit testing should reserve the same usable close target.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/window/windowFrame.ts, packages/hud/src/widgets/window/windowLayout.ts
- size: function
- cause: close box overlaps higher-priority resize band
- confidence: sure

## The window frame and its content can draw at different positions in the same frame
- where: packages/hud/src/widgets/window/window.ts:177 (draw)
- scenario: A window with a content painter starts past the right edge or is pushed outside when the host narrows. The HUD builds the content and its clip at the old position in its first pass, then window.draw clamps the bounds and paints the frame at the new position in its second pass. The first frame after the change shows an empty or partially filled window. Host placement needs to run before both passes read the bounds.
- evidence: read
- severity: medium
- fix: packages/hud/src/layerDraw.ts, packages/hud/src/widget.ts
- size: design
- cause: host placement happens in the frame paint pass
- confidence: sure

## Canceling a drag can undo the host's resize clamp
- where: packages/hud/src/widgets/window/windowDrag.ts:75 (cancel)
- scenario: Start moving a window near the right edge, narrow the host enough to clamp it left while the drag is active, then cancel the gesture. The edit restores its original bounds through host.place, bypassing clamping. The host size is already recorded, so subsequent draws at that size leave the window back outside the host. Cancellation should restore the original placement as held on the current host.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/window/window.ts
- size: function
- cause: rollback uses a position from the prior host size
- confidence: sure

## A title containing a line break can paint across the content
- where: packages/hud/src/widgets/window/windowFrame.ts:121 (drawWindowFrame)
- scenario: Set a title to "Layer 1\nDraft" in a 200 px window. Both lines fit the ellipsizer's width test, so it returns the title verbatim. The text command receives the hard break and lays out two lines with no titlebar clip, although the frame reserves a single line. The title should be normalized or truncated to one line.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: width truncation preserves hard line breaks
- confidence: sure

## Window title truncation stays stale when the font loads
- where: packages/hud/src/widgets/window/windowFrame.ts:121 (drawWindowFrame)
- scenario: Draw a stationary window before its font loads, with a title near the available width. The ellipsizer uses estimated glyph widths and the HUD caches the already-truncated string. When the font lands, the unchanged frame dependencies let that command survive, so the title can remain needlessly truncated or run under the close box until the next widget or host change. Truncation needs to be invalidated when text metrics change.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/window/window.ts
- size: function
- cause: frame dependencies omit text metric generations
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
<!-- done: 8 findings, files read: 10 -->
