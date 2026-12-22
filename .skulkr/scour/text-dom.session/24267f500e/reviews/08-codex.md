## A moved edit loses the overlay's caret-holder marker
- where: packages/text-dom/src/editOverlay.ts:63 (openEditOverlay)
- scenario: Type a trailing line break so the editing code adds a caret-holder LF, then move the active edit to another container. The new overlay adopts the children and the draft but has no entry in overlayHolder's WeakSet. A subsequent run rewrite treats that final LF as source. In particular, with a lone CR followed by the holder, the rewrite makes the CR invisible as if the two were a real CRLF, so the editable blank line disappears.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayCarry.ts, packages/text-dom/src/overlayHolder.ts
- size: function
- cause: caret-holder state keyed to the old overlay
- confidence: sure

## A second document can reuse the first document's font baseline
- where: packages/text-dom/src/overlayBaseline.ts:51 (cssBaseline)
- scenario: Open text editing in the main page and then in an iframe whose already-loaded CSS face uses the same family name, weight and style but different ascent metrics. With equal inline size and line height the iframe gets the main page's cached CSS baseline and the overlay is moved by the wrong amount. Registering the iframe font listeners does not clear entries on first use.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: baseline cache shared across document font sets
- confidence: sure

## A blur during a write can close the edit before the write succeeds
- where: packages/text-dom/src/editEnd.ts:48 (useEditEnd)
- scenario: A host's onChange focuses a canvas control while handling a commit, then throws because the write was refused. The synchronous blur invokes commit again while the first commit has cleared the draft. The nested call treats that as an empty edit, closes it and calls onEnd before the write has finished. The outer catch restores the draft but leaves the id closed, so the user's edit cannot be retried.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reentrant commit interprets an in-flight write as no open draft
- confidence: sure

## An inherited script uses the node face's metrics even for a run in a different face
- where: packages/text-dom/src/domRuns.ts:137 (runsToDom)
- scenario: Edit a superscript node with an inline run in another font whose OS/2 superscript size or shift differs. Canvas resolveRuns resolves the inherited script against the run's face. The overlay gives the span the new face but inherits the root's script size and baseline shift because writeRise sees only run.script, so the text changes size or height when editing starts.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlaySmallCaps.ts, packages/text-dom/src/runSizeCss.ts
- size: function
- cause: inherited script metrics resolved at the overlay root only
- confidence: sure

## Registered outline faces used by the overlay are missing in an iframe
- where: packages/text-dom/src/domRuns.ts:158 (writeFace)
- scenario: Mount the editor in a same-origin iframe and edit a rich-text run naming a font registered through registerFontOutlines in the host. cssFontFamily supplies a private family backed by a FontFace installed only in the host document's font set. The run in the iframe draws the fallback and can have different wrapping and caret geometry from the canvas. Waiting for the host's font promise cannot install the family in the iframe.
- evidence: read
- severity: medium
- fix: packages/font/src/domFace.ts, packages/text-dom/src/overlayStyle.ts, packages/text-dom/src/overlayOpen.ts
- size: design
- cause: outline-to-CSS font registration uses the script document
- confidence: sure

## A saved text-node offset can read beyond the overlay's text after a deletion
- where: packages/text-dom/src/domOffsets.ts:98 (domPositionToCharOffset)
- scenario: A caller saves a point four characters into a text node and then shortens that same node to two characters before converting the saved point. The result still adds four characters. The position should read as the end of the shortened node, as oversized child indices and oversized offsets in empty text nodes already do.
- evidence: read
- severity: low
- fix:
- size: line
- cause: text-piece fast path bypasses offset clamping
- confidence: sure

## Files read

packages/text-dom/src/armedStyle.ts
packages/text-dom/src/domOffsets.ts
packages/text-dom/src/domRuns.ts
packages/text-dom/src/editEnd.ts
packages/text-dom/src/editOverlay.ts
packages/text-dom/src/editSession.ts
packages/text-dom/src/heldNodeStyle.ts
packages/text-dom/src/index.ts
packages/text-dom/src/overlayBaseline.ts
packages/text-dom/src/overlayBreaks.ts
packages/text-dom/src/overlayCarry.ts
<!-- done: 6 findings, files read: 11 -->
