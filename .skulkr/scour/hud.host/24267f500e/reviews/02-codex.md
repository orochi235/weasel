## Reentrant blur can notify a widget that it gained focus after it already lost it
- where: packages/hud/src/hud.ts:124 (setFocus)
- scenario: A is focused and its onFocusChange(false) callback calls hud.focus(C) as the caller moves focus to B. The nested call blurs B and focuses C, then the outer call still invokes B.onFocusChange(true) and hud.focus(B) returns true. Only C should get the gain notification for the final transition, and focus(B) should report whether B actually holds focus.
- evidence: read
- severity: medium
- size: function
- cause: focus callbacks can supersede the transition before it finishes
- confidence: sure

## Active-descendant changes can erase an ARIA attribute the host updated
- where: packages/hud/src/accessibleMirror.ts:88 (pointActive)
- scenario: A focused list sets the canvas's aria-activedescendant to its first option. The host then writes its own active descendant. ArrowDown makes the mirror overwrite the host's new value without saving it, and blurring the list restores the value from before the initial focus. The host's update should survive cleanup as the mirror promises.
- evidence: read
- severity: low
- size: line
- cause: previous host value captured only on the first mirror write
- confidence: sure

## Detached HUDs accumulate pending font callbacks until some HUD draws text
- where: packages/hud/src/attach.ts:117 (loadDefaultFont)
- scenario: Repeatedly mount and detach default-font HUDs that draw icon-only chrome. The font registry keeps the lazy declaration's promise pending until text uses the family. Each mount adds a reaction that retains its canvas API and attachment closure, and detach only flips a flag. The old canvas references should be released at detach even if the page never draws HUD text.
- evidence: read
- severity: medium
- size: function
- cause: a shared pending lazy promise holds an uncancellable callback per attachment
- confidence: sure

## Hidden HUD layers still receive focus and can handle keys
- where: packages/hud/src/attach.ts:214 (bindHud)
- scenario: Set SceneCanvas layerVisibility for weasel-hud to false with a focusable HUD button at the clicked coordinates. The canvas excludes the layer from painting and gesture hit-testing, but pressedAt directly walks the widgets and focuses the invisible button. Tab also visits the invisible button, and Space can activate it. The hidden layer should yield the pointer and keyboard path.
- evidence: read
- severity: medium
- fix: packages/hud/src/domFocus.ts, packages/core/src/canvas/canvasExtension.ts
- size: design
- cause: DOM focus uses an ungated HUD lookup independent of the canvas layer stack
- confidence: sure

## Mirrored accessibility nodes are outside a shadow-root canvas's ARIA ID scope
- where: packages/hud/src/accessibleMirror.ts:120 (mirrorFocusedTree)
- scenario: Put a SceneCanvas in a component's shadow root and Tab into a HUD list. Its mirror is appended to the document body while aria-owns and aria-activedescendant are written to the shadow-root canvas. Those ID references cannot reach the mirror across that boundary, so assistive technology loses the list and active option. The mirror should be inserted in the canvas's own tree.
- evidence: read
- severity: medium
- size: function
- cause: mirror insertion uses ownerDocument instead of the canvas's root
- confidence: sure

## Glyph drawing clips nested SVGs that explicitly request visible overflow
- where: packages/hud/src/glyph.ts:128 (frameFor)
- scenario: Draw a mark whose source includes a nested SVG with overflow="visible" and a stroke crossing its viewport edge. icons/src/mark.ts explicitly preserves visible overflow on such viewports when generating a cutout. The HUD adds a clip regardless and leaves part of the subject under the mark where the DOM icon clears it.
- evidence: read
- severity: low
- size: line
- cause: unconditional viewport clip
- confidence: sure

## Nested SVG viewBox scaling is lost when drawing a glyph
- where: packages/hud/src/glyph.ts:128 (frameFor)
- scenario: Pass glyphCommands a glyph with a nested SVG at x=10, width=10, height=10 and viewBox="0 0 20 20", holding a rect covering that viewBox. The HUD only clips the untransformed child so it samples an off-center piece. The DOM icon scales the whole child into the nested viewport. packages/icons/src/mark.test.ts already uses this viewport shape as glyph markup.
- evidence: read
- severity: low
- size: function
- cause: viewport clipping is implemented without viewport-to-viewBox mapping
- confidence: sure

## An old detach callback can unbind a newer attachment of the same HUD
- where: packages/hud/src/attach.ts:223 (bindHud)
- scenario: Attach a HUD, call its detach callback, then attach the same HUD again. If overlapping cleanup paths call the original callback a second time, it clears focus and calls hud.unbind() on the new host while that attachment's layer and DOM listeners remain installed. The original callback should only dispose its own attachment once.
- evidence: read
- severity: medium
- size: line
- cause: detach lacks an attachment-local once guard
- confidence: sure

## A widget's hover-leave callback can recursively reenter HUD teardown
- where: packages/hud/src/hover.ts:19 (release)
- scenario: A custom widget dismisses its HUD by calling the attachment's detach callback from hoverleave. On pointer exit, release calls the callback while hovered still points to that widget. Detach calls hover.clear(), which enters release again and redelivers hoverleave until the stack overflows. The hover should already be cleared when the widget receives leave.
- evidence: read
- severity: medium
- size: function
- cause: hover ownership cleared after calling user code
- confidence: sure

## Inset shadows with zero offset and spread disappear even when they specify blur
- where: packages/hud/src/boxShadow.ts:18 (inset)
- scenario: Pass the parsed CSS shadow inset 0 0 6px #000 to boxShadowCommands for a rounded panel. The hole exactly matches the clip, so the visible shadow is empty. A 6 px blur should produce a soft shadow along the inside edges even with zero offset and spread.
- evidence: read
- severity: medium
- size: design
- cause: inset shadow rendering discards blur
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

<!-- done: 10 findings, files read: 15 -->
