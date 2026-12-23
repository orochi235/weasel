## Switching scenes can delete an empty node in the replacement scene
- where: packages/text-tools/src/editor/useSceneTextEdit.ts:257 (useSceneTextEditor)
- scenario: With dropEmpty enabled, switch scenes during an edit when the replacement scene has a blank node with the same ID. The scene-swap effect cancels the old edit, and its onEnd runs the deletion against the replacement scene. The replacement node should survive.
- evidence: read
- severity: high
- size: design
- cause: edit teardown reads the current scene
- confidence: sure

## Locking a node during editing still allows draft writes
- where: packages/text-tools/src/editor/sceneTextDrafts.ts:57 (sceneTextDrafts)
- scenario: Start editing a label whose text feeds a path effect, then lock the label via another control and keep typing. The effect continues to show the typed changes through scene overrides even though the commit refuses the locked node.
- evidence: read
- severity: medium
- size: function
- cause: draft path omits the lock guard
- confidence: sure

## Overflow text can be selected but cannot be opened by double-click
- where: packages/text-tools/src/editor/textHitAt.ts:76 (textHitAt)
- scenario: Drag a narrow text box and type a long unwrapped headline with visible overflow. Click the visible letters beyond the box. The painter exposes those line boxes for picking, but textHitAt rejects the point against the pose box before placing a caret.
- evidence: read
- severity: medium
- size: function
- cause: text-edit hit gate ignores visible overflow
- confidence: sure

## Zooming out truncates the representation of visible overflow
- where: packages/text-tools/src/node/textLadder.ts:68 (paintGreekText)
- scenario: Put a long unwrapped label in a narrow box with overflow set to visible. When zoom reaches the Greek rung, the line's bar stops at the inner box edge, even though the line extends beyond it. With clip enabled and padding present, the same clamp also cuts the bar at the inset instead of the outer clip.
- evidence: read
- severity: low
- size: function
- cause: unconditional clamp to layout width
- confidence: sure

## An outline-only label gains a filled bar when zoomed out
- where: packages/text-tools/src/node/textLadder.ts:53 (paintGreekText)
- scenario: Give a text node a null fill and a red stroke. At full detail the label is outlined in red. At the Greek rung the renderer substitutes a black filled bar regardless of the explicit fill or stroke.
- evidence: read
- severity: low
- size: function
- cause: missing fill and explicit no-fill resolve to the same fallback
- confidence: sure

## Plain-text paste strips intentional trailing paragraphs
- where: packages/text-tools/src/ingest/textHandler.ts:41 (createTextHandler)
- scenario: Paste a copied paragraph ending in two newlines. The new node stores the paragraph with both newlines removed and measures the shortened content. Opening it for editing cannot recover the copied blank paragraphs.
- evidence: read
- severity: low
- size: line
- cause: unconditional trailing newline removal
- confidence: sure

## Clipped text reports stroke bounds beyond the clip
- where: packages/text-tools/src/node/textPainter.ts:175 (drawnBounds)
- scenario: Give a clipped text node a thick stroke and a line that runs through its right edge. The draw command clips all text ink to the outer box, but drawnBounds first cuts the line box and then grows it past that edge by the stroke reach.
- evidence: read
- severity: low
- size: line
- cause: stroke outset applied after clipping
- confidence: sure

## The editing overlay leaves Greek text bars visible underneath
- where: packages/text-tools/src/editor/editingDrawOne.ts:23 (withoutText)
- scenario: Open a label for editing and zoom out until the canvas represents it with bars. The overlay still renders the text while withoutText retains the bars, which are path commands indistinguishable from the backdrop to that filter.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/node/textLadder.ts
- size: design
- cause: stand-in identifies only full-detail text commands
- confidence: likely

## The path-edit click action accepts non-text item sources
- where: packages/text-tools/src/actions/editEffectText.ts:19 (textUnder)
- scenario: Register a node painter that supplies vector items to an along-path effect and edit the effect's guide. Clicking its result with no anchor under the pointer opens the non-text item source in a text overlay. Typing can then write a text field to that source. The double-click action checks the source's text classification before opening it.
- evidence: read
- severity: medium
- size: line
- cause: effect item eligibility substitutes for text eligibility
- confidence: sure

## Open edits ignore a request to move the caret on the same node
- where: packages/text-tools/src/editor/useSceneTextEdit.ts:317 (useSceneTextEditor)
- scenario: Use the documented startEdit API to open a label, then call startEdit again on that label with caret set to end. The lower hook stores the requested caret for mount, but the unchanged edit ID leaves the existing overlay mounted with the previous selection.
- evidence: read
- severity: low
- fix: packages/text-dom/src/useTextEdit.ts
- size: function
- cause: caret option consumed only on overlay mount
- confidence: sure

## Files read

packages/text-tools/src/actionParamSchema.ts
packages/text-tools/src/actions/editEffectText.ts
packages/text-tools/src/actions/enterTextEdit.ts
packages/text-tools/src/actions/enterTextEditAt.ts
packages/text-tools/src/editor/canvasEditor.tsx
packages/text-tools/src/editor/dropEmpty.ts
packages/text-tools/src/editor/editingDrawOne.ts
packages/text-tools/src/editor/hostTextEditors.ts
packages/text-tools/src/editor/sceneTextDrafts.ts
packages/text-tools/src/editor/textEditDep.ts
packages/text-tools/src/editor/textEditScreenPose.ts
packages/text-tools/src/editor/textEditStub.ts
packages/text-tools/src/editor/textHitAt.ts
packages/text-tools/src/editor/textLayer.ts
packages/text-tools/src/editor/useSceneTextEdit.ts
packages/text-tools/src/featurePresets.ts
packages/text-tools/src/icons.gen.ts
packages/text-tools/src/index.ts
packages/text-tools/src/ingest/textHandler.ts
packages/text-tools/src/node/greekLines.ts
packages/text-tools/src/node/insert.ts
packages/text-tools/src/node/properties.ts
packages/text-tools/src/node/textFrame.ts
packages/text-tools/src/node/textItems.ts
packages/text-tools/src/node/textLadder.ts
packages/text-tools/src/node/textOutline.ts
packages/text-tools/src/node/textPainter.ts
packages/text-tools/src/presets.ts
packages/text-tools/src/testing/openAt.ts
packages/text-tools/src/testing/textPainter.ts
packages/text-tools/src/toolSets.ts
packages/text-tools/src/tools/sticky/stickyNode.ts
packages/text-tools/src/tools/sticky/useStickyTool.ts
packages/text-tools/src/tools/text/useTextTool.ts
<!-- done: 10 findings, files read: 34 -->
