## Refreshing the mirror can erase the host's newer active descendant
- where: packages/hud/src/accessibleMirror.ts:88 (pointActive)
- scenario: A focused list has a highlighted option. The host changes aria-activedescendant to its own target, then the list highlights another option without changing its tree shape. pointActive overwrites the host's target while retaining the snapshot from before the host's change. When HUD focus clears, it restores that older snapshot instead of preserving the host's newer target.
- evidence: read
- severity: low
- size: function
- cause: stale snapshot of the host attribute
- confidence: sure

## Removing the mirror can leave its ID in aria-owns
- where: packages/hud/src/accessibleMirror.ts:93 (unown)
- scenario: A host serializes its aria-owns ID list with a tab or newline before the mirror ID while the HUD has focus. On blur the mirror element is removed, but splitting only on literal spaces leaves the mirror ID attached to the preceding token. The host keeps an ownership reference to the removed element.
- evidence: read
- severity: low
- size: line
- cause: ID list split on spaces only
- confidence: sure

## Detached textless HUDs stay retained by the pending font promise
- where: packages/hud/src/attach.ts:117 (loadDefaultFont)
- scenario: Repeatedly mount and unmount a HUD containing only rectangles with the default font option. The font never starts fetching because no widget lays out text. Each attach adds a reaction to the same pending promise in the font registry. Detach changes a flag but leaves the reaction and its captured CanvasExtensionApi rooted for every old canvas.
- evidence: read
- severity: medium
- size: function
- cause: noncancelable reactions on an indefinitely pending shared promise
- confidence: sure

## Inset shadow blur is discarded
- where: packages/hud/src/boxShadow.ts:18 (inset)
- scenario: Set the menu panel's --wzl-bevel-raised token to inset 0 3px 8px #000. panelCommands parses the 8px blur and passes it to boxShadowCommands, but the inset branch only draws one solid clipped ring, leaving a hard 3px edge. The same CSS shadow has a falloff.
- evidence: read
- severity: medium
- size: function
- cause: inset ring ignores blur
- confidence: sure

## Focus wiring moves keyboard focus for pointers that never deliver a HUD press
- where: packages/hud/src/domFocus.ts:27 (wireFocus)
- scenario: With a HUD list focused, right-click a different list that claims pointer but not contextMenu. The DOM handler immediately transfers HUD focus to the second list with pointer semantics, although the recognizer only emits the pointer press stage for the primary button. An unrelated context gesture thus changes which list receives the next key.
- evidence: read
- severity: medium
- size: design
- cause: focus independently routes raw pointerdown
- confidence: sure

## Tab restarts from the canvas when its focused widget became unfocusable before the frame
- where: packages/hud/src/domFocus.ts:42 (wireFocus)
- scenario: Put three buttons in tab order and focus the middle one. Hide it and send Tab before the next paint. liveFocused clears HUD focus before moveFocus can step from the hidden button's old position, so Tab jumps to the first button rather than the third. Shift+Tab leaves the canvas instead of stepping to the first button.
- evidence: read
- severity: medium
- size: function
- cause: invalid focus cleared before the tab position is used
- confidence: sure

## Two HUD attachments to one canvas share a render cache key
- where: packages/hud/src/attach.ts:172 (bindHud)
- scenario: Attach two different HUDs, each containing a different rectangle, to one canvas. Both attaches succeed and register the same layer ID. Each layer's dependency counter starts at the same value, and the canvas command cache indexes by layer ID, so the second layer can reuse the first HUD's commands. Hit-testing still visits the second HUD's actual widgets.
- evidence: read
- severity: medium
- size: design
- cause: attachment-local state behind a shared layer ID
- confidence: sure

## An old detach call can unbind a newly attached HUD
- where: packages/hud/src/attach.ts:223 (bindHud)
- scenario: Attach a HUD, call the returned cleanup, and attach it to a second canvas. Calling the first cleanup again clears the second attachment's HUD focus and calls hud.unbind on its host. The second canvas still has its layer and DOM wiring, but widget mutations no longer reach its redraw or frame path.
- evidence: read
- severity: low
- size: line
- cause: cleanup ignores whether its own attachment already ended
- confidence: sure

## Redirecting focus during blur gives a stale widget a gain notification
- where: packages/hud/src/hud.ts:115 (setFocus)
- scenario: A custom focusable widget uses its onFocusChange(false) callback to restore focus to a launcher when it closes. While Tab tries to move from it to another widget, the blur callback focuses the launcher. The outer transition then calls onFocusChange(true) on its original target even though the launcher owns focus. The original target can leave its edit or focused visuals active with no subsequent blur.
- evidence: read
- severity: medium
- size: function
- cause: notification continues after a nested focus transition
- confidence: sure

## The accessibility mirror leaves a shadow-hosted canvas's ID reference scope
- where: packages/hud/src/accessibleMirror.ts:118 (mirrorFocusedTree)
- scenario: Mount a canvas in a shadow root and Tab into a HUD listbox. The hidden mirror is appended to document.body while the canvas's aria-owns and aria-activedescendant are ID references in the shadow tree. Those references cannot resolve the mirror or its active option across the boundary.
- evidence: read
- severity: medium
- size: function
- cause: mirror always mounts in the document tree
- confidence: sure

## HUD glyphs lose the dash phase of repository icons
- where: packages/hud/src/glyph.ts:109 (shapeCommands)
- scenario: Draw the workCommit or workBranch glyph from packages/ui/icons/repo.mjs in a HUD button. Each specifies a nonzero stroke-dashoffset to position the circle's gaps. HUD passes the dash lengths alone, so the gap pattern starts at zero phase and differs from the DOM icon.
- evidence: read
- severity: low
- size: line
- cause: stroke-dashoffset dropped from SVG presentation attributes
- confidence: sure

## Glyph opacity darkens overlaps that should fade uniformly
- where: packages/hud/src/glyph.ts:135 (frameFor)
- scenario: Call glyphCommands with a 50%-opaque group containing two overlapping solid shapes, or a 50%-opaque circle with both fill and stroke. The HUD renderer multiplies alpha into each child separately, so two opaque paints build to 75% at the overlap. SVG composites the shape or group at 50% after drawing its contents.
- evidence: read
- severity: low
- size: function
- cause: SVG opacity groups are not isolated
- confidence: sure

## Translucent ink leaves the subject visible through an icon mark's clearance
- where: packages/hud/src/glyph.ts:210 (iconCommands)
- scenario: Draw a marked icon with a translucent foreground such as #0008. The clearance's currentColor resolves to that same translucent ink, and destination-out only partially erases the underlying subject. The subject's stroke remains visible in the gap where the DOM mark's opaque mask clears it completely.
- evidence: read
- severity: low
- size: line
- cause: mask opacity depends on foreground paint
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

<!-- done: 13 findings, files read: 15 -->
