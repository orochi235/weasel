## Releasing a machine-font hold removes previously enabled local outlines
- where: packages/font/src/outline/localFonts.ts:227 (registerLocalFontOutlines)
- scenario: Enable local outlines for an installed family with enableLocalFontOutlines, then enroll that family with registerCanvasFont and acquire a hold with holdMachineFontOutlines. The permanent registration is marked registeredHere but has no sharedHolds entry. The hold replaces it, and releasing the hold deletes the replacement, leaving the variant with no outlines even though the earlier enable call remains in effect.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared acquisition treats a permanent registration as replaceable
- confidence: sure

## Width detection misses abbreviated widths after a standalone Demi weight
- where: packages/font/src/outline/localFonts.ts:206 (registerLocalFontOutlines)
- scenario: An installed family returns a face with style `Demi Cond`. The width check receives `demicond`, so the boundary-sensitive `cond` alternative misses. The condensed outline takes the normal-width 600 slot, even when the normal-width face is absent and the slot should stay empty.
- evidence: read
- severity: low
- fix:
- size: line
- cause: weight joining removes a width word boundary
- confidence: sure

## Named instances inside font collections are rejected before instance lookup
- where: packages/font/src/outline/opentypeParser.ts:256 (createOpenTypeParser)
- scenario: A collection contains a variable member whose nameID 6 is `Example-Regular` and whose fvar Bold instance has its own PostScript name `Example-Bold`. Opening the collection with `createOpenTypeParser('Example-Bold')` should produce the Bold instance. The collection lookup compares only the members' default PostScript names and rejects before requireInstanceCoordinates can match the instance. The same member supplied as a standalone sfnt takes the instance path.
- evidence: read
- severity: low
- fix: packages/font/src/outline/sfnt.ts
- size: design
- cause: member selection only matches default face names
- confidence: sure

## Files read

packages/font/src/outline/localFonts.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 3 findings, files read: 2 -->
