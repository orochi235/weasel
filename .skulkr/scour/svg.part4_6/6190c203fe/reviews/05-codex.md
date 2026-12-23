## A rounded rectangle loses a to-only animation on its implicit corner radius
- where: packages/svg/src/underlyingValue.ts:42 (ownValueOf)
- scenario: A 100 by 50 rectangle declares `ry="10"` with no `rx`, then animates `rx` with `to="20"`. Its effective horizontal radius starts at 10. The base lookup returns null for absent rx, so the SMIL reader drops the animation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: coupled rectangle radius default missing
- confidence: sure

## Legacy zero kerning is silently treated as the font's default kerning
- where: packages/svg/src/unreadProperties.ts:54 (UNREAD_INHERITED)
- scenario: An SVG 1.1 text element sets `kerning="0"` on “AV” to suppress the font's built-in pair adjustment. The importer uses the font's own spacing and suppresses the diagnostic even though the spacing can change.
- evidence: read
- severity: low
- fix:
- size: line
- cause: zero kerning mistaken for automatic kerning
- confidence: sure

## Collecting unpack bounds copies every preceding sibling for each draft
- where: packages/svg/src/unpackFiles.ts:57 (treeBounds)
- scenario: Dropping a vector export with one group of 20,000 marks copies roughly 200 million references while building the child index for fit and centering. The browser can stall on insertion even though the bounds pass only needs to append each mark once.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: quadratic sibling array rebuilding
- confidence: sure

## Dropped SVGs flatten registered live path effects
- where: packages/svg/src/unpackFiles.ts:127 (unpackSvgFiles)
- scenario: Drop an exported SVG with a live path effect and source leaves into a scene where its derivation is registered. The drafts link the sources, but unpack omits the scene's path-effect derivations when materializing specs, so the effect becomes static paths even though the scene can run it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing path-effect registry forwarding
- confidence: sure

## Use references do not decode percent-encoded fragment IDs
- where: packages/svg/src/use.ts:61 (parseUse)
- scenario: An icon with `id="café"` is referenced as `href="#caf%C3%A9"`. The browser resolves the fragment to the icon, but the importer looks up the literal escaped spelling, warns that it is undefined, and drops the copy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw URL fragment used as DOM ID
- confidence: sure

## Symbol instances ignore the viewport size and origin from their viewBox
- where: packages/svg/src/use.ts:96 (drawSymbol)
- scenario: A sprite declares a symbol with `viewBox="0 0 24 24"` and instances it with `width="48" height="48"`. The imported icon stays 24 units across despite its 48-unit viewport. The warning reports the omitted mapping, but the geometry still differs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: symbol children bypass viewport mapping
- confidence: sure

## Warm-up misses a failed outline load for a resolved font variant
- where: packages/svg/src/warm.ts:100 (loadOutlinesOf)
- scenario: An outline export requests bold for a family that supplies only regular. Layout resolves to regular, whose registered outline loader fails. The outline loader settles normally and warm-up queries the unregistered bold slot, so it resolves without reporting the failed load. The exporter can then fall back to live text.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failure check only uses requested face keys
- confidence: sure

## Files read

packages/svg/src/underlyingValue.ts
packages/svg/src/unpack.ts
packages/svg/src/unpackFiles.ts
packages/svg/src/unreadProperties.ts
packages/svg/src/use.ts
packages/svg/src/useInstances.ts
packages/svg/src/userScale.ts
packages/svg/src/viewBox.ts
packages/svg/src/viewportUnits.ts
packages/svg/src/warm.ts

<!-- done: 7 findings, files read: 10 -->
