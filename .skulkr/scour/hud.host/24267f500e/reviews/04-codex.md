## A highlight move can overwrite the host's newer active descendant and restore an obsolete one
- where: packages/hud/src/accessibleMirror.ts:89 (pointActive)
- scenario: A canvas starts with active descendant A, the HUD mirrors a focused list, and the host sets its own descendant B while the mirror exists. Moving the list highlight writes another mirror ID without saving B. Blurring restores A. The host's change to B should survive, as the attachment promises.
- evidence: read
- severity: low
- fix: packages/hud/src/accessibleMirror.ts
- size: line
- cause: the baseline is captured only on the first mirror write
- confidence: sure

## Detaching the mirror can leave a dangling owned ID after ARIA whitespace is rewritten
- where: packages/hud/src/accessibleMirror.ts:94 (unown)
- scenario: While the mirror is attached, the host rewrites its valid ownership list with a newline between a host ID and the mirror ID. Detach splits on spaces and fails to remove the mirror ID before removing its element. Only the host ID should remain.
- evidence: read
- severity: low
- fix: packages/hud/src/accessibleMirror.ts
- size: line
- cause: IDREF tokenization recognizes only literal spaces
- confidence: sure

## Detached HUDs accumulate listeners on an unused lazy font
- where: packages/hud/src/attach.ts:119 (loadDefaultFont)
- scenario: Repeatedly mount and unmount a HUD using only rectangles or images. The default atlas is declared lazily and its shared promise stays pending until text uses it. Every attach adds a promise reaction that captures the canvas API. Detach merely flips a flag, leaving every reaction and its captured state reachable for as long as the atlas goes unused.
- evidence: read
- severity: medium
- fix: packages/hud/src/attach.ts, packages/font/src/registerFont.ts
- size: design
- cause: an indefinitely pending shared promise has no detachable listener
- confidence: sure

## Calling an old detach twice unbinds a newer attachment
- where: packages/hud/src/attach.ts:223 (bindHud)
- scenario: Save the detach from attachHud, call it, then reattach the same HUD on a second canvas. Call the saved detach again during cleanup. The old teardown clears the HUD's new focus and unbinds its current host, so widgets on the second canvas stop scheduling redraws. A completed detach should have no effect on subsequent attachments.
- evidence: read
- severity: medium
- fix: packages/hud/src/attach.ts
- size: line
- cause: teardown is neither guarded nor tied to its attachment
- confidence: sure

## Detaching can leave a widget focused when a blur subscriber moves focus
- where: packages/hud/src/attach.ts:232 (bindHud)
- scenario: A focus subscriber moves focus to button B when it hears null, as in the focus reentry pattern covered by the menu host tests. Detach while button A is focused. Teardown reports null while the HUD can still take focus, so B takes it and survives unbind. Reattaching then carries B over from the old canvas when focus should have been cleared.
- evidence: read
- severity: medium
- fix: packages/hud/src/attach.ts, packages/hud/src/hud.ts
- size: design
- cause: attachment teardown allows reentrant focus acquisition during the final blur
- confidence: sure

## HUD reports an incoming widget as focused after a blur callback redirects focus
- where: packages/hud/src/hud.ts:125 (setFocus)
- scenario: With A focused, call hud.focus(B). A's onFocusChange(false) redirects focus to C. The nested transition calls B with false and C with true, then the original transition calls B with true even though C holds focus. A widget that enters keyboard mode on true stays armed after it has lost focus. The abandoned transition should never tell B that it gained focus after C.
- evidence: read
- severity: medium
- fix: packages/hud/src/hud.ts
- size: function
- cause: widget callbacks keep running after a reentrant focus transition supersedes them
- confidence: sure

## focus and moveFocus return targets that callbacks have already blurred
- where: packages/hud/src/hud.ts:185 (focus, moveFocus)
- scenario: A subscribeFocus listener immediately blurs B when B gets focus, as in hud.shrunk.test.ts. hud.focus(B) still returns true although its documented return answers whether B now holds focus. Likewise moveFocus returns B, so wireFocus consumes a forward Tab on a target that declined focus and leaves the user on the canvas.
- evidence: read
- severity: medium
- fix: packages/hud/src/hud.ts, packages/hud/src/domFocus.ts
- size: function
- cause: focus methods return the proposed target without reading the settled state
- confidence: sure

## A shadow-root canvas cannot resolve its accessibility mirror by ID
- where: packages/hud/src/accessibleMirror.ts:117 (mirrorFocusedTree)
- scenario: Mount a canvas inside a custom element's shadow root and focus a HUD list. The mirror is attached to document.body, so aria-owns and aria-activedescendant on the canvas point to IDs outside its tree scope. The canvas should own and point to nodes that its ID references can resolve.
- evidence: read
- severity: medium
- fix: packages/hud/src/accessibleMirror.ts
- size: function
- cause: the mirror is always mounted in the document tree
- confidence: sure

## Hover leave can be delivered again during synchronous teardown
- where: packages/hud/src/hover.ts:22 (createHover)
- scenario: A custom widget's hoverleave callback closes the canvas by calling the saved detach. Canvas leave still holds the hovered widget while invoking the callback, and detach calls hover.clear(), dispatching hoverleave again. A callback that always detaches recurses. The old hover should already be released before calling the widget.
- evidence: read
- severity: medium
- fix: packages/hud/src/hover.ts, packages/hud/src/attach.ts
- size: function
- cause: hover state is cleared after a reentrant consumer callback
- confidence: sure

## Inset box shadows discard their blur radius
- where: packages/hud/src/boxShadow.ts:18 (inset)
- scenario: Pass a CSS shadow parsed from inset 3px 3px 6px black. The command is a solid clipped ring with a sharp inner edge, identical to the zero-blur version. The exported boxShadowCommands advertises a CSS box-shadow list and should soften the inset edge by the requested blur.
- evidence: read
- severity: medium
- fix: packages/hud/src/boxShadow.ts
- size: function
- cause: the inset path ignores blur
- confidence: sure

## SVG group opacity accumulates where glyph strokes overlap
- where: packages/hud/src/glyph.ts:136 (frameFor)
- scenario: Render a glyph with two crossing strokes inside a g with opacity="0.5". The commands fade each child to half opacity before blending and the crossing reaches 75 percent opacity. DOM SVG composites the group once and paints the crossing at 50 percent. A shape with both fill and stroke has the same problem in its shared opacity wrapper.
- evidence: read
- severity: medium
- fix: packages/hud/src/glyph.ts
- size: function
- cause: the opacity group does not request isolated compositing
- confidence: sure

## Glyph stroke dash offsets are dropped
- where: packages/hud/src/glyph.ts:109 (shapeCommands)
- scenario: Render a line with stroke-dasharray="4 2" and stroke-dashoffset="2" through glyphCommands. The stroke has the expected dash lengths but starts at phase zero, shifting each dash relative to the DOM Icon. The mark generator also emits stroke-dashoffset on dashed outline cuts.
- evidence: read
- severity: low
- fix: packages/hud/src/glyph.ts
- size: line
- cause: dash length is mapped without dash phase
- confidence: sure

## Nested SVG glyph viewports clip without positioning their contents
- where: packages/hud/src/glyph.ts:138 (frameFor)
- scenario: A custom icon contains an svg at x=10, y=0, width=10, height=10 with viewBox="0 0 20 20" holding a filled 20-by-20 rect, the viewport shape exercised in the icons mark tests. The HUD clips the unscaled rect rather than moving and scaling its coordinates into the viewport. A rect occupying just the left half of that viewBox disappears in the HUD although it is visible in the DOM Icon.
- evidence: read
- severity: low
- fix: packages/hud/src/glyph.ts
- size: design
- cause: viewport mapping is replaced with a clip alone
- confidence: sure

## SVG skew transforms disappear in HUD glyphs
- where: packages/hud/src/glyph.ts:51 (transformOf)
- scenario: A custom icon uses transform="skewX(20)" to slant a rectangular path. The canvas glyph draws it upright since the transform dispatch returns null, while the DOM Icon draws the slant.
- evidence: read
- severity: low
- fix: packages/hud/src/glyph.ts
- size: line
- cause: the transform parser omits both SVG skew functions
- confidence: sure

## A right-click moves HUD keyboard focus through the primary-press path
- where: packages/hud/src/domFocus.ts:27 (onPointerDown)
- scenario: Tab to a HUD button, then right-click a different button that claims pointer but has no context-menu action. The DOM listener focuses the second button and hides its ring. The dispatcher matches hud.press only on primary presses, so the second button never receives the down event this focus change was intended to precede. The unrelated context-menu gesture should leave keyboard focus alone.
- evidence: read
- severity: medium
- fix: packages/hud/src/domFocus.ts
- size: line
- cause: the focus listener bypasses the primary button filter
- confidence: sure

## A HUD attached with an already focused button never announces its name until a frame runs
- where: packages/hud/src/domFocus.ts:70 (wireFocus)
- scenario: Focus a button on a headless HUD, then attach it to a canvas whose paint is suspended, such as a hidden surface. The accessibility mirror initializes from the current widget but the live region starts empty and waits for a new focus event or a frame. The initial focused widget's label should populate the live region during attachment.
- evidence: read
- severity: low
- fix: packages/hud/src/domFocus.ts
- size: line
- cause: the live region has no initial synchronization
- confidence: sure

## Mirrored list separators omit their accessible names
- where: packages/hud/src/accessibleMirror.ts:60 (build)
- scenario: Focus a resizable list cut whose accessibleTree reports a leaf separator with label 'Pinned' and its current range. The mirror places Pinned in textContent. The separator role takes its accessible name from an author-supplied naming attribute, so its range has no accessible label. The separator should receive the same explicit label as a named container.
- evidence: read
- severity: medium
- fix: packages/hud/src/accessibleMirror.ts
- size: line
- cause: DOM text is used for every leaf regardless of its naming rules
- confidence: sure

## A retained HUD layer keeps an obsolete focus ring after the widget turns it off
- where: packages/hud/src/layerDeps.ts:35 (createLayerDeps)
- scenario: A custom focused widget exposes focusRing through a getter so it can take over its own focus indication in an edit. It switches the getter to false and asks for a repaint while its own drawing commands, bounds, focus, and declared draw deps stay the same. The retained HUD layer returns the same key and continues to show the old host ring. The host draws that ring independently and should include its toggle in its own validity check.
- evidence: read
- severity: low
- fix: packages/hud/src/layerDeps.ts
- size: function
- cause: layer dependencies omit the focused widget's ring setting
- confidence: sure

## Files read

packages/hud/src/accessibleMirror.ts
packages/hud/src/actionParamSchema.ts
packages/hud/src/attach.ts
packages/hud/src/boxShadow.ts
packages/hud/src/colors.ts
packages/hud/src/domFocus.ts
packages/hud/src/fonts/registerDefaultFont.ts
packages/hud/src/glyph.ts
packages/hud/src/host.ts
packages/hud/src/hover.ts
packages/hud/src/hud.ts
packages/hud/src/hudCanvas.fixture.tsx
packages/hud/src/hudEdits.fixture.tsx
packages/hud/src/index.ts
packages/hud/src/layerDeps.ts

<!-- done: 18 findings, files read: 15 -->
